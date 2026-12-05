#include <fstream>
#include <boost/asio.hpp>
#include <boost/beast/core.hpp>
#include <boost/beast/http.hpp>
#include <regex>
#include <cctype>
#include <chrono>
#include <ctime>
#include <cstdio>
#include <cstdlib>

#include "dwn/server.hpp"
#include "dwn/errors.hpp"
#include "dwn/utils.hpp"
#include "dwn/leveldb_storage.hpp"
#include <boost/beast/core.hpp>
#include <boost/beast/http.hpp>
#include <boost/beast/websocket.hpp>
#include <boost/asio/strand.hpp>
#include <iostream>
#include <chrono>
#include <fstream>
#include <filesystem>

namespace dwn {

namespace {
std::string dwn_ui_root(){
    const char* env = std::getenv("DWN_UI_ROOT");
    return env && *env ? std::string(env) : "/var/www/dwn-ui";
}

std::string ui_mime(const std::string& file){
    auto ext = std::filesystem::path(file).extension().string();
    if(ext == ".html") return "text/html; charset=utf-8";
    if(ext == ".css") return "text/css; charset=utf-8";
    if(ext == ".js") return "application/javascript; charset=utf-8";
    if(ext == ".json") return "application/json; charset=utf-8";
    if(ext == ".svg") return "image/svg+xml";
    if(ext == ".png") return "image/png";
    if(ext == ".jpg" || ext == ".jpeg") return "image/jpeg";
    if(ext == ".ico") return "image/x-icon";
    return "application/octet-stream";
}

bool serve_dwn_ui(const std::string& target,
                  const boost::beast::http::request<boost::beast::http::string_body>& req,
                  boost::beast::http::response<boost::beast::http::string_body>& res){
    namespace fs = std::filesystem;
    namespace http = boost::beast::http;

    if(req.method() != http::verb::get && req.method() != http::verb::head) return false;

    std::string path = target;
    auto q = path.find('?');
    if(q != std::string::npos) path.resize(q);

    std::string rel;
    if(path == "/" || path == "/index.html") rel = "index.html";
    else if(path == "/records") rel = "records.html";
    else if(path == "/media") rel = "media.html";
    else if(path == "/health-ui") rel = "health.html";
    else if(path == "/developer") rel = "developer.html";
    else if(path.rfind("/ui/", 0) == 0) rel = path.substr(4);
    else return false;

    if(rel.empty() || rel.find("..") != std::string::npos || rel.front() == '/') return false;

    fs::path file = fs::path(dwn_ui_root()) / rel;
    if(!fs::exists(file) || !fs::is_regular_file(file)) return false;

    std::ifstream in(file, std::ios::binary);
    if(!in) return false;

    std::string body((std::istreambuf_iterator<char>(in)), std::istreambuf_iterator<char>());

    res.result(http::status::ok);
    res.set(http::field::content_type, ui_mime(file.string()));
    res.set(http::field::cache_control, "no-store");
    if(req.method() == http::verb::get) res.body() = std::move(body);
    res.prepare_payload();
    return true;
}
}
namespace beast = boost::beast;
namespace http = beast::http;
namespace websocket = beast::websocket;
namespace net = boost::asio;
using tcp = net::ip::tcp;

DwnServer::DwnServer(const Config& cfg, Storage& storage, AuthVerifier& auth)
    : config_(cfg), storage_(storage), auth_(auth), ioc_(1) {
    dispatcher_.set_storage(&storage_);
    dispatcher_.set_auth(&auth_);
    dispatcher_.set_config(&config_);
    dispatcher_.register_method("dwn.processMessage",
        [this](const JsonRpcRequest& req){ return dispatcher_.handle_process_message(req); });
}

DwnServer::~DwnServer(){ stop(); }

nlohmann::json DwnServer::health_json(){
    bool db = storage_.health_check();
    return {{"ok", db}, {"service","DWN"}, {"storage","leveldb"}, {"database", db}};
}
nlohmann::json DwnServer::info_json(){
    return {
        {"server", config_.server_name},
        {"version", config_.version},
        {"protocol","DWN"},
        {"websocketSupport", true},
        {"storage","leveldb"}
    };
}
nlohmann::json DwnServer::metrics_json(){
    return {{"uptime","unknown"},{"rateLimitPerMin", config_.rate_limit_per_min},{"maxRequestBytes", config_.max_request_bytes}};
}

void DwnServer::handle_database_snapshot(
    const http::request<http::string_body>& req,
    http::response<http::string_body>& res,
    const std::string& name){

    auto* db = dynamic_cast<LevelDbStorage*>(&storage_);
    if(!db){
        res.result(http::status::not_implemented);
        res.set(http::field::content_type, "application/json");
        res.body() = R"({"ok":false,"error":"LevelDB snapshot backend unavailable"})";
        res.prepare_payload();
        return;
    }

    try {
        if(req.method() == http::verb::put){
            auto body = nlohmann::json::parse(req.body());

            nlohmann::json data =
                body.contains("data") ? body["data"] : body;

            std::string pushedAt =
                body.value("pushedAt", std::string());

            if(!db->put_database_snapshot(name, data, pushedAt)){
                res.result(http::status::internal_server_error);
                res.set(http::field::content_type, "application/json");
                res.body() = R"({"ok":false,"error":"snapshot write failed"})";
                res.prepare_payload();
                return;
            }

            res.result(http::status::ok);
            res.set(http::field::content_type, "application/json");
            res.body() = nlohmann::json{
                {"ok", true},
                {"stored", true},
                {"name", name},
                {"pushedAt", pushedAt.empty() ? nlohmann::json(nullptr) : nlohmann::json(pushedAt)}
            }.dump();
            res.prepare_payload();
            return;
        }

        if(req.method() == http::verb::get){
            std::string pushedAt;
            auto data = db->get_database_snapshot(name, &pushedAt);

            if(!data){
                res.result(http::status::not_found);
                res.set(http::field::content_type, "application/json");
                res.body() = nlohmann::json{
                    {"ok", false},
                    {"error", "snapshot not found"},
                    {"name", name}
                }.dump();
                res.prepare_payload();
                return;
            }

            res.result(http::status::ok);
            res.set(http::field::content_type, "application/json");
            res.body() = nlohmann::json{
                {"ok", true},
                {"name", name},
                {"data", *data},
                {"pushedAt", pushedAt}
            }.dump();
            res.prepare_payload();
            return;
        }

        res.result(http::status::method_not_allowed);
        res.set(http::field::content_type, "application/json");
        res.body() = R"({"ok":false,"error":"method not allowed"})";
        res.prepare_payload();

    } catch(const std::exception& e){
        res.result(http::status::bad_request);
        res.set(http::field::content_type, "application/json");
        res.body() = nlohmann::json{
            {"ok", false},
            {"error", std::string("snapshot request failed: ") + e.what()}
        }.dump();
        res.prepare_payload();
    }
}

bool DwnServer::check_rate_limit(const std::string& ip){
    std::lock_guard<std::mutex> lock(rate_mu_);
    auto now = std::chrono::steady_clock::now();
    auto& b = rate_buckets_[ip];
    if(std::chrono::duration_cast<std::chrono::minutes>(now - b.window_start).count() >=1){
        b.window_start = now; b.count=0;
    }
    b.count++;
    return b.count <= config_.rate_limit_per_min;
}

void DwnServer::handle_http(http::request<http::string_body>& req, http::response<http::string_body>& res){
    res.version(req.version());
    res.keep_alive(false);
    std::string target(req.target());

    // Security: request size already limited by beast body limit
    if(target=="/health"){
        res.result(http::status::ok);
        res.set(http::field::content_type,"application/json");
        res.body() = health_json().dump();
        res.prepare_payload(); return;
    }
    if(target=="/info"){
        res.result(http::status::ok);
        res.set(http::field::content_type,"application/json");
        res.body() = info_json().dump();
        res.prepare_payload(); return;
    }
    if(target=="/metrics"){
        res.result(http::status::ok);
        res.set(http::field::content_type,"application/json");
        res.body() = metrics_json().dump();
        res.prepare_payload(); return;
    }
    if(target=="/version"){
        res.result(http::status::ok);
        res.set(http::field::content_type,"application/json");
        res.body() = nlohmann::json{{"version", config_.version}}.dump();
        res.prepare_payload(); return;
    }
    // Milan REST user provisioning compatibility routes.
    const std::vector<std::string> provisionPrefixes = {
        "/api/dwn/users/provision",
        "/api/dwn/user/provision"
    };

    for(const auto& route : provisionPrefixes){
        if(target == route && req.method() == http::verb::post){
            try {
                auto body = nlohmann::json::parse(req.body());
                const std::string did = body.value("did", "");

                if(did.empty()){
                    res.result(http::status::bad_request);
                    res.set(http::field::content_type, "application/json");
                    res.body() = R"({"ok":false,"error":"did required"})";
                    res.prepare_payload();
                    return;
                }

                if(!storage_.ensure_tenant(did)){
                    res.result(http::status::internal_server_error);
                    res.set(http::field::content_type, "application/json");
                    res.body() = R"({"ok":false,"error":"tenant provisioning failed"})";
                    res.prepare_payload();
                    return;
                }

                res.result(http::status::ok);
                res.set(http::field::content_type, "application/json");
                res.body() = nlohmann::json{
                    {"ok", true},
                    {"provisioned", true},
                    {"spaceId", body.value("spaceId", "")},
                    {"ownerDid", did},
                    {"did", did},
                    {"userId", body.value("userId", "")},
                    {"email", body.value("email", "")},
                    {"realDwnProtocol", true}
                }.dump();
                res.prepare_payload();
                return;
            } catch(const std::exception& e){
                res.result(http::status::bad_request);
                res.set(http::field::content_type, "application/json");
                res.body() = nlohmann::json{
                    {"ok", false},
                    {"error", std::string("provision failed: ") + e.what()}
                }.dump();
                res.prepare_payload();
                return;
            }
        }
    }

    // Milan REST database snapshot compatibility routes.
    // These map to the same LevelDB-backed snapshot store.
    const std::vector<std::string> snapshotPrefixes = {
        "/api/dwn/database/",
        "/api/dwn/database/write/",
        "/api/dwn/database/read/",
        "/api/dwn/snapshot/",
        "/api/dwn/db/",
        "/api/dwn/databases/",
        "/api/dwn/database/snapshot/",
    };

    for(const auto& prefix : snapshotPrefixes){
        if(target.rfind(prefix, 0) == 0 && target.size() > prefix.size()){
            const std::string name = target.substr(prefix.size());
            handle_database_snapshot(req, res, name);
            return;
        }
    }

    // MILAN-BLOBS-INTERNAL-START
    if(target.rfind("/internal/blobs/", 0) == 0){
        auto reply = [&](http::status st, const nlohmann::json& body){
            res.result(st);
            res.set(http::field::content_type, "application/json");
            res.body() = body.dump();
            res.prepare_payload();
        };
        const char* blTokEnv = std::getenv("DWN_RPC_TOKEN");
        const std::string blExpected = std::string("Bearer ") + (blTokEnv ? blTokEnv : "");
        if(!blTokEnv || !*blTokEnv || std::string(req[http::field::authorization]) != blExpected){
            reply(http::status::unauthorized, nlohmann::json{{"error", "Unauthorized"}});
            return;
        }
        if(req.method() != http::verb::post){
            reply(http::status::method_not_allowed, nlohmann::json{{"error", "POST only"}});
            return;
        }
        static const std::regex blDidRe("^did:milan:[0-9a-f]{32}$");
        static const std::regex blIdRe("^[A-Za-z0-9_.-]{1,100}$");
        const char* blOwnerEnv = std::getenv("DWN_OWNER_DID");
        const std::string blOwner = blOwnerEnv ? blOwnerEnv : "";
        auto* bdb = dynamic_cast<LevelDbStorage*>(&storage_);
        if(!std::regex_match(blOwner, blDidRe) || !bdb){
            reply(http::status::service_unavailable, nlohmann::json{{"error", "blob store unavailable"}});
            return;
        }
        auto hdrIndex = [&](long& out){
            try { out = std::stol(std::string(req["X-Blob-Index"])); } catch(...) { return false; }
            return out >= 0 && out <= 100000;
        };
        try {
            if(target == "/internal/blobs/chunk"){
                const std::string id = std::string(req["X-Blob-Id"]);
                long idx = 0;
                if(!std::regex_match(id, blIdRe) || !hdrIndex(idx) || req.body().empty() || req.body().size() > 1024 * 1024){
                    reply(http::status::bad_request, nlohmann::json{{"error", "invalid chunk"}});
                    return;
                }
                storage_.ensure_tenant(blOwner);
                if(!bdb->put_blob_chunk(blOwner, id, static_cast<uint32_t>(idx), req.body())){
                    reply(http::status::internal_server_error, nlohmann::json{{"error", "chunk write failed"}});
                    return;
                }
                reply(http::status::created, nlohmann::json{{"ok", true}, {"index", idx}, {"bytes", req.body().size()}});
                return;
            }
            if(target == "/internal/blobs/get"){
                const std::string id = std::string(req["X-Blob-Id"]);
                long idx = 0;
                if(!std::regex_match(id, blIdRe) || !hdrIndex(idx)){
                    reply(http::status::bad_request, nlohmann::json{{"error", "invalid chunk request"}});
                    return;
                }
                auto chunk = bdb->get_blob_chunk(blOwner, id, static_cast<uint32_t>(idx));
                if(!chunk){
                    reply(http::status::not_found, nlohmann::json{{"error", "chunk not found"}});
                    return;
                }
                res.result(http::status::ok);
                res.set(http::field::content_type, "application/octet-stream");
                res.body() = *chunk;
                res.prepare_payload();
                return;
            }
            auto body = nlohmann::json::parse(req.body());
            const std::string id = body.value("blobId", "");
            if(!std::regex_match(id, blIdRe)){
                reply(http::status::bad_request, nlohmann::json{{"error", "invalid blob id"}});
                return;
            }
            if(target == "/internal/blobs/commit"){
                const long chunks = body.value("chunks", 0L);
                const unsigned long long size = body.value("size", 0ULL);
                const std::string mime = body.value("mime", "application/octet-stream");
                if(chunks < 1 || chunks > 100001 || mime.size() > 100){
                    reply(http::status::bad_request, nlohmann::json{{"error", "invalid commit"}});
                    return;
                }
                unsigned long long total = 0;
                for(long i = 0; i < chunks; i++){
                    auto ch = bdb->get_blob_chunk(blOwner, id, static_cast<uint32_t>(i));
                    if(!ch){
                        reply(http::status::bad_request, nlohmann::json{{"error", "missing chunk"}, {"index", i}});
                        return;
                    }
                    total += ch->size();
                }
                if(total != size){
                    reply(http::status::bad_request, nlohmann::json{{"error", "size mismatch"}, {"stored", total}});
                    return;
                }
                const char* qEnv = std::getenv("DWN_QUOTA_BYTES");
                unsigned long long quota = 0;
                if(qEnv && *qEnv){ try { quota = std::stoull(qEnv); } catch(...) { quota = 0; } }
                if(quota > 0){
                    unsigned long long oldSize = 0;
                    auto oldMeta = bdb->get_blob_meta(blOwner, id);
                    if(oldMeta) oldSize = oldMeta->value("size", 0ULL);
                    const unsigned long long usedNow = bdb->tenant_blob_bytes(blOwner);
                    if(usedNow - oldSize + size > quota){
                        bdb->delete_blob(blOwner, id);
                        reply(http::status::payload_too_large, nlohmann::json{{"error", "DWN storage quota exceeded"}, {"usedBytes", usedNow - oldSize}, {"quotaBytes", quota}});
                        return;
                    }
                }
                nlohmann::json meta{{"chunks", chunks}, {"size", size}, {"mime", mime}};
                if(!bdb->put_blob_meta(blOwner, id, meta)){
                    reply(http::status::internal_server_error, nlohmann::json{{"error", "meta write failed"}});
                    return;
                }
                reply(http::status::created, nlohmann::json{{"ok", true}, {"meta", meta}});
                return;
            }
            if(target == "/internal/blobs/meta"){
                auto meta = bdb->get_blob_meta(blOwner, id);
                if(!meta){
                    reply(http::status::not_found, nlohmann::json{{"error", "blob not found"}});
                    return;
                }
                reply(http::status::ok, *meta);
                return;
            }
            if(target == "/internal/blobs/delete"){
                reply(http::status::ok, nlohmann::json{{"deleted", bdb->delete_blob(blOwner, id)}});
                return;
            }
            reply(http::status::not_found, nlohmann::json{{"error", "unknown blob route"}});
            return;
        } catch(const std::exception& e){
            reply(http::status::bad_request, nlohmann::json{{"error", std::string("blob request failed: ") + e.what()}});
            return;
        }
    }
    if(target == "/internal/usage"){
        res.set(http::field::content_type, "application/json");
        const char* uTok = std::getenv("DWN_RPC_TOKEN");
        const char* uOwner = std::getenv("DWN_OWNER_DID");
        auto* udb = dynamic_cast<LevelDbStorage*>(&storage_);
        if(!uTok || !*uTok || std::string(req[http::field::authorization]) != std::string("Bearer ") + uTok || !uOwner || !udb){
            res.result(http::status::unauthorized);
            res.body() = R"({"error":"Unauthorized"})";
        } else {
            res.result(http::status::ok);
            res.body() = nlohmann::json{{"blobBytes", udb->tenant_blob_bytes(uOwner)}}.dump();
        }
        res.prepare_payload();
        return;
    }
    // MILAN-BLOBS-INTERNAL-END
    // MILAN-RECORDS-INTERNAL-START
    if(target.rfind("/internal/records/", 0) == 0){
        auto reply = [&](http::status st, const nlohmann::json& body){
            res.result(st);
            res.set(http::field::content_type, "application/json");
            res.body() = body.dump();
            res.prepare_payload();
        };
        const char* recTokEnv = std::getenv("DWN_RPC_TOKEN");
        const std::string recExpected = std::string("Bearer ") + (recTokEnv ? recTokEnv : "");
        if(!recTokEnv || !*recTokEnv || std::string(req[http::field::authorization]) != recExpected){
            reply(http::status::unauthorized, nlohmann::json{{"error", "Unauthorized"}});
            return;
        }
        if(req.method() != http::verb::post){
            reply(http::status::method_not_allowed, nlohmann::json{{"error", "POST only"}});
            return;
        }
        static const std::regex recDidRe("^did:milan:[0-9a-f]{32}$");
        static const std::regex recProtoRe("^[a-z0-9-]{1,40}$");
        static const std::regex recIdRe("^[A-Za-z0-9_.-]{1,100}$");
        const char* recOwnerEnv = std::getenv("DWN_OWNER_DID");
        const std::string recOwner = recOwnerEnv ? recOwnerEnv : "";
        if(!std::regex_match(recOwner, recDidRe)){
            reply(http::status::service_unavailable, nlohmann::json{{"error", "this DWN instance has no owner DID"}});
            return;
        }
        auto recNowMs = [](){
            return static_cast<long long>(std::chrono::duration_cast<std::chrono::milliseconds>(
                std::chrono::system_clock::now().time_since_epoch()).count());
        };
        auto recIso = [](long long ms){
            std::time_t t = static_cast<std::time_t>(ms / 1000);
            std::tm tmv{};
            gmtime_r(&t, &tmv);
            char buf[32];
            std::strftime(buf, sizeof(buf), "%Y-%m-%dT%H:%M:%S", &tmv);
            char out[48];
            std::snprintf(out, sizeof(out), "%s.%03lldZ", buf, ms % 1000);
            return std::string(out);
        };
        auto recData = [](const Record& r){
            return nlohmann::json::parse(std::string(r.data.begin(), r.data.end()));
        };
        auto recCreated = [](const Record& r){
            return r.metadata.is_object() ? r.metadata.value("createdMs", 0LL) : 0LL;
        };
        try {
            auto body = nlohmann::json::parse(req.body());

            if(target == "/internal/records/write"){
                const std::string id = body.value("recordId", "");
                const std::string proto = body.value("protocol", "");
                const std::string ppath = body.value("protocolPath", "");
                long long createdMs = 0;
                if(body.contains("createdMs") && body["createdMs"].is_number_integer()) createdMs = body["createdMs"].get<long long>();
                if(createdMs <= 0) createdMs = recNowMs();
                if(!std::regex_match(id, recIdRe) || !std::regex_match(proto, recProtoRe) || ppath.size() > 200 || !body.contains("data") || !body["data"].is_object()){
                    reply(http::status::bad_request, nlohmann::json{{"error", "invalid record"}});
                    return;
                }
                const std::string raw = body["data"].dump();
                if(raw.size() > 256 * 1024){
                    reply(http::status::payload_too_large, nlohmann::json{{"error", "record too large"}});
                    return;
                }
                storage_.ensure_tenant(recOwner);
                Record r;
                r.recordId = id;
                r.targetDid = recOwner;
                r.ownerDid = recOwner;
                r.schema = "milan/" + proto;
                r.dataFormat = "application/json";
                r.protocol = proto;
                r.protocolPath = ppath;
                r.recipient = "";
                r.published = body.value("published", false);
                r.dateCreated = recIso(createdMs);
                r.dateModified = recIso(recNowMs());
                r.deleted = false;
                r.metadata = nlohmann::json{{"createdMs", createdMs}};
                r.data.assign(raw.begin(), raw.end());
                r.dataSize = r.data.size();
                if(!storage_.write_record(r)){
                    reply(http::status::internal_server_error, nlohmann::json{{"error", "storage write failed"}});
                    return;
                }
                reply(http::status::created, nlohmann::json{{"ok", true}, {"recordId", id}, {"createdMs", createdMs}});
                return;
            }

            if(target == "/internal/records/read"){
                const std::string id = body.value("recordId", "");
                if(!std::regex_match(id, recIdRe)){
                    reply(http::status::bad_request, nlohmann::json{{"error", "invalid record id"}});
                    return;
                }
                auto rec = storage_.read_record(recOwner, id);
                if(!rec || rec->deleted){
                    reply(http::status::not_found, nlohmann::json{{"error", "not found"}});
                    return;
                }
                reply(http::status::ok, nlohmann::json{{"recordId", rec->recordId}, {"protocol", rec->protocol},
                    {"protocolPath", rec->protocolPath}, {"createdMs", recCreated(*rec)}, {"data", recData(*rec)}});
                return;
            }

            if(target == "/internal/records/query"){
                const std::string proto = body.value("protocol", "");
                const std::string ppath = body.value("protocolPath", "");
                if(!std::regex_match(proto, recProtoRe) || ppath.size() > 200){
                    reply(http::status::bad_request, nlohmann::json{{"error", "invalid query"}});
                    return;
                }
                const long long beforeMs = body.value("beforeMs", 0LL);
                int limit = body.value("limit", 25);
                if(limit < 1) limit = 1;
                if(limit > 200) limit = 200;
                RecordsFilter f;
                f.protocol = proto;
                if(!ppath.empty()) f.protocolPath = ppath;
                f.limit = 5000;
                f.offset = 0;
                auto recs = storage_.query_records(recOwner, f);
                nlohmann::json items = nlohmann::json::array();
                for(const auto& m : recs){
                    const long long cm = recCreated(m);
                    if(beforeMs > 0 && cm >= beforeMs) continue;
                    auto full = storage_.read_record(recOwner, m.recordId);
                    if(!full || full->deleted) continue;
                    try {
                        items.push_back(nlohmann::json{{"recordId", full->recordId}, {"protocolPath", full->protocolPath},
                            {"createdMs", cm}, {"data", recData(*full)}});
                    } catch(...) { continue; }
                    if(static_cast<int>(items.size()) >= limit) break;
                }
                reply(http::status::ok, nlohmann::json{{"items", items}});
                return;
            }

            if(target == "/internal/records/delete"){
                const std::string id = body.value("recordId", "");
                if(!std::regex_match(id, recIdRe)){
                    reply(http::status::bad_request, nlohmann::json{{"error", "invalid record id"}});
                    return;
                }
                const bool ok = storage_.delete_record(recOwner, id, false);
                reply(http::status::ok, nlohmann::json{{"deleted", ok}});
                return;
            }

            reply(http::status::not_found, nlohmann::json{{"error", "unknown records route"}});
            return;
        } catch(const std::exception& e){
            reply(http::status::bad_request, nlohmann::json{{"error", std::string("records request failed: ") + e.what()}});
            return;
        }
    }
    // MILAN-RECORDS-INTERNAL-END
    // MILAN-CHAT-INTERNAL-START
    // MILAN-CHAT-FED v1: each user's own DWN instance stores its copy; delivery is engine-to-engine
    if(target.rfind("/internal/chat/", 0) == 0 || target.rfind("/federation/chat/", 0) == 0){
        auto reply = [&](http::status st, const nlohmann::json& body){
            res.result(st);
            res.set(http::field::content_type, "application/json");
            res.body() = body.dump();
            res.prepare_payload();
        };
        const bool isFed = target.rfind("/federation/chat/", 0) == 0;
        const char* tokEnv = std::getenv(isFed ? "DWN_FED_TOKEN" : "DWN_RPC_TOKEN");
        const std::string tokExpected = std::string("Bearer ") + (tokEnv ? tokEnv : "");
        if(!tokEnv || !*tokEnv || std::string(req[http::field::authorization]) != tokExpected){
            reply(http::status::unauthorized, nlohmann::json{{"error", "Unauthorized"}});
            return;
        }
        if(req.method() != http::verb::post){
            reply(http::status::method_not_allowed, nlohmann::json{{"error", "POST only"}});
            return;
        }
        static const std::regex didRe("^did:milan:[0-9a-f]{32}$");
        auto isDid = [&](const std::string& v){ return std::regex_match(v, didRe); };
        const char* ownerEnv = std::getenv("DWN_OWNER_DID");
        const std::string owner = ownerEnv ? ownerEnv : "";
        if(!isDid(owner)){
            reply(http::status::service_unavailable, nlohmann::json{{"error", "this DWN instance has no owner DID"}});
            return;
        }
        auto nowMs = [](){
            return static_cast<long long>(std::chrono::duration_cast<std::chrono::milliseconds>(
                std::chrono::system_clock::now().time_since_epoch()).count());
        };
        auto isoFromMs = [](long long ms){
            std::time_t t = static_cast<std::time_t>(ms / 1000);
            std::tm tmv{};
            gmtime_r(&t, &tmv);
            char buf[32];
            std::strftime(buf, sizeof(buf), "%Y-%m-%dT%H:%M:%S", &tmv);
            char out[48];
            std::snprintf(out, sizeof(out), "%s.%03lldZ", buf, ms % 1000);
            return std::string(out);
        };
        auto safeId = [](const std::string& v){
            std::string o;
            for(char c : v){
                if(std::isalnum(static_cast<unsigned char>(c)) || c == '-' || c == '_' || c == '.') o.push_back(c);
            }
            if(o.size() > 64) o.resize(64);
            return o;
        };
        auto parseData = [](const Record& r){
            return nlohmann::json::parse(std::string(r.data.begin(), r.data.end()));
        };
        auto makeRec = [&](const std::string& tenant, const std::string& peer, const nlohmann::json& m){
            Record r;
            r.recordId = m.at("messageId").get<std::string>();
            r.targetDid = tenant;
            r.ownerDid = m.at("senderDid").get<std::string>();
            r.schema = "milan/chat-message";
            r.dataFormat = "application/json";
            r.protocol = "milan-chat";
            r.protocolPath = "chat/" + peer;
            r.recipient = m.at("recipientDid").get<std::string>();
            r.published = false;
            r.dateCreated = isoFromMs(m.at("sentMs").get<long long>());
            r.dateModified = isoFromMs(nowMs());
            r.deleted = false;
            r.metadata = nlohmann::json{{"kind", "chat"}};
            const std::string raw = m.dump();
            r.data.assign(raw.begin(), raw.end());
            r.dataSize = r.data.size();
            return r;
        };
        auto peerPort = [](const std::string& did){
            const char* rp = std::getenv("DWN_REGISTRY");
            std::ifstream f(rp && *rp ? rp : "/etc/milan-dwn/registry.tsv");
            std::string line;
            while(std::getline(f, line)){
                const auto tab = line.find('\t');
                if(tab == std::string::npos) continue;
                if(line.substr(0, tab) == did){
                    try { return std::stoi(line.substr(tab + 1)); } catch(...) { return 0; }
                }
            }
            return 0;
        };
        auto fedPost = [](int port, const std::string& path, const nlohmann::json& payload){
            const char* fedTok = std::getenv("DWN_FED_TOKEN");
            if(!fedTok || !*fedTok || port <= 0) return 0;
            try {
                boost::asio::io_context ioc;
                boost::asio::ip::tcp::resolver resolver(ioc);
                boost::beast::tcp_stream stream(ioc);
                stream.expires_after(std::chrono::seconds(3));
                stream.connect(resolver.resolve("127.0.0.1", std::to_string(port)));
                boost::beast::http::request<boost::beast::http::string_body> rq{boost::beast::http::verb::post, path, 11};
                rq.set(boost::beast::http::field::host, "127.0.0.1");
                rq.set(boost::beast::http::field::authorization, std::string("Bearer ") + fedTok);
                rq.set(boost::beast::http::field::content_type, "application/json");
                rq.body() = payload.dump();
                rq.prepare_payload();
                boost::beast::http::write(stream, rq);
                boost::beast::flat_buffer buf;
                boost::beast::http::response<boost::beast::http::string_body> rs;
                boost::beast::http::read(stream, buf, rs);
                boost::beast::error_code ec;
                stream.socket().shutdown(boost::asio::ip::tcp::socket::shutdown_both, ec);
                return static_cast<int>(rs.result_int());
            } catch(...) { return 0; }
        };
        try {
            auto body = nlohmann::json::parse(req.body());

            if(target == "/internal/chat/send"){
                const std::string to = body.value("recipientDid", "");
                const std::string text = body.value("text", "");
                const std::string rawId = body.value("messageId", "");
                const std::string mid = safeId(rawId);
                if(!isDid(to) || to == owner || mid.empty() || mid != rawId || text.empty() || text.size() > 4000){
                    reply(http::status::bad_request, nlohmann::json{{"error", "invalid chat message"}});
                    return;
                }
                storage_.ensure_tenant(owner);
                nlohmann::json m;
                auto existing = storage_.read_record(owner, mid);
                if(existing && !existing->deleted){
                    m = parseData(*existing);
                    if(m.value("senderDid", "") != owner){
                        reply(http::status::conflict, nlohmann::json{{"error", "message id already used"}});
                        return;
                    }
                } else {
                    m = nlohmann::json{{"messageId", mid}, {"senderDid", owner}, {"recipientDid", to},
                                       {"text", text}, {"sentMs", nowMs()}, {"readMs", nullptr}};
                    if(!storage_.write_record(makeRec(owner, to, m))){
                        reply(http::status::internal_server_error, nlohmann::json{{"error", "storage write failed"}});
                        return;
                    }
                }
                const int port = peerPort(to);
                const bool delivered = fedPost(port, "/federation/chat/deliver", m) == 201;
                reply(http::status::created, nlohmann::json{{"message", m}, {"delivered", delivered}, {"peerFound", port > 0}});
                return;
            }

            if(target == "/federation/chat/deliver"){
                const std::string from = body.value("senderDid", "");
                const std::string to = body.value("recipientDid", "");
                const std::string text = body.value("text", "");
                const std::string rawId = body.value("messageId", "");
                const std::string mid = safeId(rawId);
                long long sentMs = 0;
                if(body.contains("sentMs") && body["sentMs"].is_number_integer()) sentMs = body["sentMs"].get<long long>();
                if(to != owner || !isDid(from) || from == owner || mid.empty() || mid != rawId || text.empty() || text.size() > 4000 || sentMs <= 0){
                    reply(http::status::bad_request, nlohmann::json{{"error", "invalid delivery"}});
                    return;
                }
                storage_.ensure_tenant(owner);
                auto existing = storage_.read_record(owner, mid);
                if(!existing || existing->deleted){
                    nlohmann::json m{{"messageId", mid}, {"senderDid", from}, {"recipientDid", owner},
                                     {"text", text}, {"sentMs", sentMs}, {"readMs", nullptr}};
                    if(!storage_.write_record(makeRec(owner, from, m))){
                        reply(http::status::internal_server_error, nlohmann::json{{"error", "storage write failed"}});
                        return;
                    }
                }
                reply(http::status::created, nlohmann::json{{"stored", true}});
                return;
            }

            if(target == "/internal/chat/history"){
                const std::string peer = body.value("peerDid", "");
                if(!isDid(peer)){
                    reply(http::status::bad_request, nlohmann::json{{"error", "invalid did"}});
                    return;
                }
                const long long afterMs = body.value("afterMs", 0LL);
                int limit = body.value("limit", 200);
                if(limit < 1) limit = 1;
                if(limit > 500) limit = 500;
                RecordsFilter f;
                f.protocolPath = "chat/" + peer;
                f.limit = limit;
                f.offset = 0;
                auto recs = storage_.query_records(owner, f);
                nlohmann::json arr = nlohmann::json::array();
                for(auto it = recs.rbegin(); it != recs.rend(); ++it){
                    try {
                        auto full = storage_.read_record(owner, it->recordId);
                        if(!full) continue;
                        auto m = parseData(*full);
                        if(m.value("sentMs", 0LL) < afterMs) continue;
                        if(m.value("hiddenForMe", false)) continue;
                        arr.push_back(m);
                    } catch(...) {}
                }
                reply(http::status::ok, nlohmann::json{{"messages", arr}});
                return;
            }

            if(target == "/internal/chat/read"){
                const std::string sender = body.value("senderDid", "");
                if(!isDid(sender) || !body.contains("messageIds") || !body["messageIds"].is_array()){
                    reply(http::status::bad_request, nlohmann::json{{"error", "invalid read request"}});
                    return;
                }
                const long long now = nowMs();
                nlohmann::json updated = nlohmann::json::array();
                int n = 0;
                for(const auto& idj : body["messageIds"]){
                    if(++n > 200) break;
                    if(!idj.is_string()) continue;
                    const std::string id = safeId(idj.get<std::string>());
                    if(id.empty()) continue;
                    auto rec = storage_.read_record(owner, id);
                    if(!rec || rec->deleted) continue;
                    auto m = parseData(*rec);
                    if(m.value("recipientDid", "") != owner || m.value("senderDid", "") != sender) continue;
                    if(m.contains("readMs") && !m["readMs"].is_null()) continue;
                    m["readMs"] = now;
                    storage_.write_record(makeRec(owner, sender, m));
                    updated.push_back(id);
                }
                bool notified = false;
                if(!updated.empty()){
                    notified = fedPost(peerPort(sender), "/federation/chat/read",
                        nlohmann::json{{"readerDid", owner}, {"messageIds", updated}, {"readMs", now}}) == 200;
                }
                reply(http::status::ok, nlohmann::json{{"readMs", now}, {"updated", updated}, {"notified", notified}});
                return;
            }

            if(target == "/federation/chat/read"){
                const std::string reader = body.value("readerDid", "");
                long long readMs = 0;
                if(body.contains("readMs") && body["readMs"].is_number_integer()) readMs = body["readMs"].get<long long>();
                if(!isDid(reader) || reader == owner || readMs <= 0 || !body.contains("messageIds") || !body["messageIds"].is_array()){
                    reply(http::status::bad_request, nlohmann::json{{"error", "invalid read notice"}});
                    return;
                }
                int count = 0, n = 0;
                for(const auto& idj : body["messageIds"]){
                    if(++n > 200) break;
                    if(!idj.is_string()) continue;
                    const std::string id = safeId(idj.get<std::string>());
                    if(id.empty()) continue;
                    auto rec = storage_.read_record(owner, id);
                    if(!rec || rec->deleted) continue;
                    auto m = parseData(*rec);
                    if(m.value("senderDid", "") != owner || m.value("recipientDid", "") != reader) continue;
                    if(m.contains("readMs") && !m["readMs"].is_null()) continue;
                    m["readMs"] = readMs;
                    storage_.write_record(makeRec(owner, reader, m));
                    count++;
                }
                reply(http::status::ok, nlohmann::json{{"updated", count}});
                return;
            }

            if(target == "/internal/chat/delete"){
                const std::string peer = body.value("peerDid", "");
                const std::string rawId = body.value("messageId", "");
                const std::string mid = safeId(rawId);
                const std::string mode = body.value("mode", "");
                if(!isDid(peer) || peer == owner || mid.empty() || mid != rawId || (mode != "me" && mode != "everyone")){
                    reply(http::status::bad_request, nlohmann::json{{"error", "invalid delete request"}});
                    return;
                }
                auto rec = storage_.read_record(owner, mid);
                if(!rec || rec->deleted){
                    reply(http::status::not_found, nlohmann::json{{"error", "message not found"}});
                    return;
                }
                auto m = parseData(*rec);
                const std::string sender = m.value("senderDid", "");
                const std::string recipient = m.value("recipientDid", "");
                if(!((sender == owner && recipient == peer) || (sender == peer && recipient == owner))){
                    reply(http::status::not_found, nlohmann::json{{"error", "message not found"}});
                    return;
                }
                const long long now = nowMs();
                if(mode == "me"){
                    m["text"] = "";
                    m["hiddenForMe"] = true;
                    m["deletedAt"] = now;
                    if(!storage_.write_record(makeRec(owner, peer, m))){
                        reply(http::status::internal_server_error, nlohmann::json{{"error", "storage write failed"}});
                        return;
                    }
                    reply(http::status::ok, nlohmann::json{{"hidden", true}, {"messageId", mid}});
                    return;
                }
                if(sender != owner){
                    reply(http::status::forbidden, nlohmann::json{{"error", "only the sender can delete for everyone"}});
                    return;
                }
                m["text"] = "";
                m["deletedForEveryone"] = true;
                m["deletedAt"] = now;
                m["deletedByDid"] = owner;
                if(!storage_.write_record(makeRec(owner, peer, m))){
                    reply(http::status::internal_server_error, nlohmann::json{{"error", "storage write failed"}});
                    return;
                }
                const bool notified = fedPost(peerPort(peer), "/federation/chat/delete",
                    nlohmann::json{{"senderDid", owner}, {"messageId", mid}, {"deletedAt", now}}) == 200;
                reply(http::status::ok, nlohmann::json{{"message", m}, {"notified", notified}});
                return;
            }

            if(target == "/federation/chat/delete"){
                const std::string sender = body.value("senderDid", "");
                const std::string rawId = body.value("messageId", "");
                const std::string mid = safeId(rawId);
                long long deletedAt = 0;
                if(body.contains("deletedAt") && body["deletedAt"].is_number_integer()) deletedAt = body["deletedAt"].get<long long>();
                if(!isDid(sender) || sender == owner || mid.empty() || mid != rawId || deletedAt <= 0){
                    reply(http::status::bad_request, nlohmann::json{{"error", "invalid delete notice"}});
                    return;
                }
                auto rec = storage_.read_record(owner, mid);
                if(!rec || rec->deleted){
                    reply(http::status::ok, nlohmann::json{{"updated", 0}});
                    return;
                }
                auto m = parseData(*rec);
                if(m.value("senderDid", "") != sender || m.value("recipientDid", "") != owner){
                    reply(http::status::ok, nlohmann::json{{"updated", 0}});
                    return;
                }
                m["text"] = "";
                m["deletedForEveryone"] = true;
                m["deletedAt"] = deletedAt;
                m["deletedByDid"] = sender;
                storage_.write_record(makeRec(owner, sender, m));
                reply(http::status::ok, nlohmann::json{{"updated", 1}});
                return;
            }

            reply(http::status::not_found, nlohmann::json{{"error", "unknown chat route"}});
            return;
        } catch(const std::exception& e){
            reply(http::status::bad_request, nlohmann::json{{"error", std::string("chat request failed: ") + e.what()}});
            return;
        }
    }
    // MILAN-CHAT-INTERNAL-END
    if(target=="/json-rpc" && req.method()==http::verb::post){
        const std::string authz = std::string(req[http::field::authorization]);
        const char* rpcTokEnv = std::getenv("DWN_RPC_TOKEN");
        const std::string rpcExpected = std::string("Bearer ") + (rpcTokEnv ? rpcTokEnv : "");
        if(!rpcTokEnv || !*rpcTokEnv || authz != rpcExpected){
            res.result(http::status::unauthorized);
            res.set(http::field::content_type,"application/json");
            res.body() = R"({"error":"Unauthorized"})";
            res.prepare_payload();
            return;
        }
        // Rate limit check
        std::string ip = "unknown"; // would extract from socket in handle_session
        // Process JSON-RPC
        try {
            auto jsonReq = parse_json_rpc(req.body(), config_.max_request_bytes);
            auto jsonResp = dispatcher_.dispatch(jsonReq);
            res.result(http::status::ok);
            res.set(http::field::content_type,"application/json");
            res.body() = response_to_json(jsonResp).dump();
        } catch(const DwnError& e){
            res.result(http::status::ok);
            res.set(http::field::content_type,"application/json");
            auto errResp = make_error(nullptr, (int)e.code, e.what(), e.detail);
            res.body() = response_to_json(errResp).dump();
        } catch(const std::exception& ex){
            res.result(http::status::bad_request);
            res.set(http::field::content_type,"application/json");
            res.body() = nlohmann::json{{"error", ex.what()}}.dump();
        }
        res.prepare_payload(); return;
    }
    if(serve_dwn_ui(target, req, res)) return;

    // 404
    res.result(http::status::not_found);
    res.set(http::field::content_type,"application/json");
    res.body() = nlohmann::json{{"error","Not found"},{"path", target}}.dump();
    res.prepare_payload();
}

void DwnServer::handle_session(tcp::socket socket){
    try {
        beast::flat_buffer buffer;
        // Check if websocket upgrade
        http::request<http::string_body> req;
        http::read(socket, buffer, req);

        std::string ip = socket.remote_endpoint().address().to_string();
        if(!check_rate_limit(ip)){
            http::response<http::string_body> res{http::status::too_many_requests, req.version()};
            res.set(http::field::content_type,"application/json");
            res.body() = R"({"error":"Too many requests"})";
            res.prepare_payload();
            http::write(socket, res);
            return;
        }

        if(websocket::is_upgrade(req)){
            websocket::stream<tcp::socket> ws{std::move(socket)};
            ws.accept(req);
            for(;;){
                beast::flat_buffer wsBuf;
                ws.read(wsBuf);
                std::string msg = beast::buffers_to_string(wsBuf.data());
                try {
                    auto jsonReq = parse_json_rpc(msg, config_.max_request_bytes);
                    auto jsonResp = dispatcher_.dispatch(jsonReq);
                    std::string out = response_to_json(jsonResp).dump();
                    ws.text(true);
                    ws.write(net::buffer(out));
                } catch(...){
                    // send error
                    nlohmann::json err = {{"jsonrpc","2.0"},{"id",nullptr},{"error",{{"code",-32600},{"message","Invalid Request"}}}};
                    ws.write(net::buffer(err.dump()));
                }
            }
        } else {
            http::response<http::string_body> res;
            handle_http(req, res);
            http::write(socket, res);
        }
    } catch(const std::exception& e){
        // session error, log
        std::cerr << "session error: " << e.what() << "\n";
    }
}

void DwnServer::do_accept(){
    acceptor_->async_accept([this](beast::error_code ec, tcp::socket socket){
        if(!ec){
            std::thread([this, s=std::move(socket)]() mutable { handle_session(std::move(s)); }).detach();
        }
        if(running_) do_accept();
    });
}

void DwnServer::run(){
    running_=true;
    auto addr = net::ip::make_address(config_.host);
    tcp::endpoint ep{addr, config_.port};
    acceptor_ = std::make_unique<tcp::acceptor>(ioc_, ep);
    std::cout << "Mini-DWN listening on " << config_.host << ":" << config_.port << "\n";
    do_accept();
    ioc_.run();
}

void DwnServer::stop(){
    running_=false;
    try { ioc_.stop(); if(acceptor_ && acceptor_->is_open()) acceptor_->close(); } catch(...) {}
}

} // namespace dwn
