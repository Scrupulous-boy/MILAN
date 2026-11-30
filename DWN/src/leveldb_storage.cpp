#include <sodium.h>
#include <cstring>
#include <cstdlib>
#include <leveldb/write_batch.h>
#include <memory>
#include <cstdio>
#include <leveldb/write_batch.h>
#include "dwn/leveldb_storage.hpp"
#include <chrono>
#include <random>
#include <sstream>
#include <iostream>

namespace dwn {

static std::string json_record(const Record& r) {
    nlohmann::json j = {
        {"recordId", r.recordId},
        {"targetDid", r.targetDid},
        {"ownerDid", r.ownerDid},
        {"schema", r.schema},
        {"dataFormat", r.dataFormat},
        {"protocol", r.protocol},
        {"protocolPath", r.protocolPath},
        {"recipient", r.recipient},
        {"published", r.published},
        {"dateCreated", r.dateCreated},
        {"dateModified", r.dateModified},
        {"deleted", r.deleted},
        {"metadata", r.metadata},
        {"dataCid", r.dataCid},
        {"dataSize", r.dataSize},
        {"lastEventId", r.lastEventId}
    };
    return j.dump();
}

static Record parse_record(const std::string& s) {
    auto j = nlohmann::json::parse(s);
    Record r;
    r.recordId = j.value("recordId", "");
    r.targetDid = j.value("targetDid", "");
    r.ownerDid = j.value("ownerDid", "");
    r.schema = j.value("schema", "");
    r.dataFormat = j.value("dataFormat", "");
    r.protocol = j.value("protocol", "");
    r.protocolPath = j.value("protocolPath", "");
    r.recipient = j.value("recipient", "");
    r.published = j.value("published", false);
    r.dateCreated = j.value("dateCreated", "");
    r.dateModified = j.value("dateModified", "");
    r.deleted = j.value("deleted", false);
    r.metadata = j.value("metadata", nlohmann::json::object());
    r.dataCid = j.value("dataCid", "");
    r.dataSize = j.value("dataSize", 0ULL);
    r.lastEventId = j.value("lastEventId", "");
    return r;
}

// ===== MILAN encryption at rest: every LevelDB value is sealed with XChaCha20-Poly1305 =====
static const char MILAN_ENC_MAGIC[] = "MENC1";
static const size_t MILAN_ENC_MAGIC_LEN = 5;
class MilanEncDB : public leveldb::DB {
public:
    MilanEncDB(leveldb::DB* inner, const unsigned char* key) : inner_(inner) { std::memcpy(key_, key, sizeof(key_)); }
    ~MilanEncDB() override { delete inner_; sodium_memzero(key_, sizeof(key_)); }
    static bool sealed(const leveldb::Slice& v) {
        return v.size() >= MILAN_ENC_MAGIC_LEN + crypto_aead_xchacha20poly1305_ietf_NPUBBYTES + crypto_aead_xchacha20poly1305_ietf_ABYTES
            && std::memcmp(v.data(), MILAN_ENC_MAGIC, MILAN_ENC_MAGIC_LEN) == 0;
    }
    std::string enc(const leveldb::Slice& v) const {
        std::string out(MILAN_ENC_MAGIC_LEN + crypto_aead_xchacha20poly1305_ietf_NPUBBYTES + v.size() + crypto_aead_xchacha20poly1305_ietf_ABYTES, '\0');
        std::memcpy(&out[0], MILAN_ENC_MAGIC, MILAN_ENC_MAGIC_LEN);
        unsigned char* nonce = reinterpret_cast<unsigned char*>(&out[MILAN_ENC_MAGIC_LEN]);
        randombytes_buf(nonce, crypto_aead_xchacha20poly1305_ietf_NPUBBYTES);
        unsigned long long clen = 0;
        crypto_aead_xchacha20poly1305_ietf_encrypt(nonce + crypto_aead_xchacha20poly1305_ietf_NPUBBYTES, &clen,
            reinterpret_cast<const unsigned char*>(v.data()), v.size(), nullptr, 0, nullptr, nonce, key_);
        out.resize(MILAN_ENC_MAGIC_LEN + crypto_aead_xchacha20poly1305_ietf_NPUBBYTES + clen);
        return out;
    }
    std::string dec(const leveldb::Slice& v) const {
        if (!sealed(v)) return v.ToString();
        const unsigned char* nonce = reinterpret_cast<const unsigned char*>(v.data()) + MILAN_ENC_MAGIC_LEN;
        const unsigned char* ct = nonce + crypto_aead_xchacha20poly1305_ietf_NPUBBYTES;
        const size_t clen = v.size() - MILAN_ENC_MAGIC_LEN - crypto_aead_xchacha20poly1305_ietf_NPUBBYTES;
        std::string out(clen - crypto_aead_xchacha20poly1305_ietf_ABYTES, '\0');
        unsigned long long mlen = 0;
        if (crypto_aead_xchacha20poly1305_ietf_decrypt(reinterpret_cast<unsigned char*>(&out[0]), &mlen, nullptr, ct, clen, nullptr, 0, nonce, key_) != 0)
            throw std::runtime_error("LevelDB value failed authentication");
        out.resize(mlen);
        return out;
    }
    leveldb::Status Put(const leveldb::WriteOptions& o, const leveldb::Slice& k, const leveldb::Slice& v) override { return inner_->Put(o, k, enc(v)); }
    leveldb::Status Delete(const leveldb::WriteOptions& o, const leveldb::Slice& k) override { return inner_->Delete(o, k); }
    leveldb::Status Write(const leveldb::WriteOptions& o, leveldb::WriteBatch* b) override {
        struct H : public leveldb::WriteBatch::Handler {
            leveldb::WriteBatch* out = nullptr; const MilanEncDB* db = nullptr;
            void Put(const leveldb::Slice& k, const leveldb::Slice& v) override { out->Put(k, db->enc(v)); }
            void Delete(const leveldb::Slice& k) override { out->Delete(k); }
        } h;
        leveldb::WriteBatch sealedBatch;
        h.out = &sealedBatch; h.db = this;
        auto st = b->Iterate(&h);
        if (!st.ok()) return st;
        return inner_->Write(o, &sealedBatch);
    }
    leveldb::Status Get(const leveldb::ReadOptions& o, const leveldb::Slice& k, std::string* v) override {
        std::string raw;
        auto st = inner_->Get(o, k, &raw);
        if (st.ok()) *v = dec(raw);
        return st;
    }
    leveldb::Iterator* NewIterator(const leveldb::ReadOptions& o) override;
    const leveldb::Snapshot* GetSnapshot() override { return inner_->GetSnapshot(); }
    void ReleaseSnapshot(const leveldb::Snapshot* s) override { inner_->ReleaseSnapshot(s); }
    bool GetProperty(const leveldb::Slice& p, std::string* v) override { return inner_->GetProperty(p, v); }
    void GetApproximateSizes(const leveldb::Range* r, int n, uint64_t* s) override { inner_->GetApproximateSizes(r, n, s); }
    void CompactRange(const leveldb::Slice* b, const leveldb::Slice* e) override { inner_->CompactRange(b, e); }
private:
    leveldb::DB* inner_;
    unsigned char key_[crypto_aead_xchacha20poly1305_ietf_KEYBYTES];
};
class MilanDecIter : public leveldb::Iterator {
public:
    MilanDecIter(leveldb::Iterator* in, const MilanEncDB* db) : in_(in), db_(db) {}
    ~MilanDecIter() override { delete in_; }
    bool Valid() const override { return in_->Valid(); }
    void SeekToFirst() override { in_->SeekToFirst(); cached_ = false; }
    void SeekToLast() override { in_->SeekToLast(); cached_ = false; }
    void Seek(const leveldb::Slice& t) override { in_->Seek(t); cached_ = false; }
    void Next() override { in_->Next(); cached_ = false; }
    void Prev() override { in_->Prev(); cached_ = false; }
    leveldb::Slice key() const override { return in_->key(); }
    leveldb::Slice value() const override {
        if (!cached_) { val_ = db_->dec(in_->value()); cached_ = true; }
        return leveldb::Slice(val_);
    }
    leveldb::Status status() const override { return in_->status(); }
private:
    leveldb::Iterator* in_;
    const MilanEncDB* db_;
    mutable std::string val_;
    mutable bool cached_ = false;
};
leveldb::Iterator* MilanEncDB::NewIterator(const leveldb::ReadOptions& o) { return new MilanDecIter(inner_->NewIterator(o), this); }
static leveldb::DB* milan_wrap_encryption(leveldb::DB* db) {
    const char* hex = std::getenv("DWN_DATA_KEY");
    unsigned char key[crypto_aead_xchacha20poly1305_ietf_KEYBYTES];
    size_t klen = 0;
    if (!hex || std::strlen(hex) != 64 || sodium_init() < 0 ||
        sodium_hex2bin(key, sizeof(key), hex, 64, nullptr, &klen, nullptr) != 0 || klen != sizeof(key)) {
        std::cout << "LevelDB encryption: off\n";
        return db;
    }
    auto* e = new MilanEncDB(db, key);
    sodium_memzero(key, sizeof(key));
    const std::string marker = "~milan|encryption-v1";
    std::string m;
    if (!db->Get(leveldb::ReadOptions(), marker, &m).ok()) {
        size_t n = 0;
        leveldb::WriteBatch wb;
        std::unique_ptr<leveldb::Iterator> it(db->NewIterator(leveldb::ReadOptions()));
        for (it->SeekToFirst(); it->Valid(); it->Next()) {
            if (MilanEncDB::sealed(it->value())) continue;
            wb.Put(it->key(), e->enc(it->value()));
            if (++n % 500 == 0) { db->Write(leveldb::WriteOptions(), &wb); wb.Clear(); }
        }
        db->Write(leveldb::WriteOptions(), &wb);
        it.reset();
        db->Put(leveldb::WriteOptions(), marker, e->enc("1"));
        db->CompactRange(nullptr, nullptr);
        std::cout << "LevelDB encryption: on (XChaCha20-Poly1305), sealed " << n << " existing values\n";
    } else {
        std::cout << "LevelDB encryption: on (XChaCha20-Poly1305)\n";
    }
    return e;
}

LevelDbStorage::LevelDbStorage(const std::string& path) : path_(path) {
    leveldb::Options options;
    options.create_if_missing = true;
    auto s = leveldb::DB::Open(options, path_, &db_);
    if (!s.ok()) throw std::runtime_error("LevelDB open failed: " + s.ToString());
    db_ = milan_wrap_encryption(db_);
    std::cout << "LevelDB: " << path_ << "\n";
}

LevelDbStorage::~LevelDbStorage() {
    std::lock_guard<std::mutex> lock(mu_);
    delete db_;
    db_ = nullptr;
}

std::string LevelDbStorage::record_meta_key(const std::string& targetDid,
                                            const std::string& recordId) const {
    return "message|" + targetDid + "|" + recordId;
}

std::string LevelDbStorage::record_data_key(const std::string& targetDid,
                                            const std::string& recordId) const {
    return "data|" + targetDid + "|" + recordId;
}

std::string LevelDbStorage::tenant_key(const std::string& targetDid) const {
    return "tenant|" + targetDid;
}

std::string LevelDbStorage::snapshot_key(const std::string& name) const {
    return "snapshot|" + name;
}

std::string LevelDbStorage::event_prefix(const std::string& targetDid) const {
    return "event|" + targetDid + "|";
}

bool LevelDbStorage::health_check() {
    std::lock_guard<std::mutex> lock(mu_);
    if (!db_) return false;
    leveldb::WriteOptions wo;
    leveldb::ReadOptions ro;
    const std::string key = "__health__";
    const std::string value = "ok";
    auto w = db_->Put(wo, key, value);
    if (!w.ok()) return false;
    std::string out;
    auto r = db_->Get(ro, key, &out);
    db_->Delete(wo, key);
    return r.ok() && out == value;
}

bool LevelDbStorage::ensure_tenant(const std::string& targetDid) {
    std::lock_guard<std::mutex> lock(mu_);
    leveldb::WriteOptions wo;
    return db_->Put(wo, tenant_key(targetDid), "1").ok();
}

bool LevelDbStorage::put_database_snapshot(const std::string& name,
                                             const nlohmann::json& data,
                                             const std::string& pushedAt) {
    std::lock_guard<std::mutex> lock(mu_);
    nlohmann::json j = {
        {"data", data},
        {"pushedAt", pushedAt}
    };
    return db_->Put(leveldb::WriteOptions(), snapshot_key(name), j.dump()).ok();
}

std::optional<nlohmann::json> LevelDbStorage::get_database_snapshot(
    const std::string& name, std::string* pushedAt) {
    std::lock_guard<std::mutex> lock(mu_);
    std::string raw;
    auto s = db_->Get(leveldb::ReadOptions(), snapshot_key(name), &raw);
    if (!s.ok()) return std::nullopt;

    try {
        auto j = nlohmann::json::parse(raw);
        if (pushedAt) *pushedAt = j.value("pushedAt", "");
        return j.value("data", nlohmann::json::object());
    } catch (...) {
        return std::nullopt;
    }
}

bool LevelDbStorage::write_record(const Record& record) {
    std::lock_guard<std::mutex> lock(mu_);
    leveldb::WriteBatch batch;

    batch.Put(record_meta_key(record.targetDid, record.recordId), json_record(record));

    // REAL BINARY PAYLOAD:
    // DataStore logical namespace stores the exact record.data bytes,
    // not a filename, not a base64 JSON envelope.
    leveldb::Slice binaryData(
        reinterpret_cast<const char*>(record.data.data()),
        record.data.size()
    );
    batch.Put(record_data_key(record.targetDid, record.recordId), binaryData);

    auto s = db_->Write(leveldb::WriteOptions(), &batch);
    return s.ok();
}

std::optional<Record> LevelDbStorage::read_record(const std::string& targetDid,
                                                    const std::string& recordId) {
    std::lock_guard<std::mutex> lock(mu_);

    std::string meta;
    auto ms = db_->Get(leveldb::ReadOptions(),
                       record_meta_key(targetDid, recordId), &meta);
    if (!ms.ok()) return std::nullopt;

    Record r;
    try {
        r = parse_record(meta);
    } catch (...) {
        return std::nullopt;
    }

    if (r.deleted) return std::nullopt;

    std::string bytes;
    auto ds = db_->Get(leveldb::ReadOptions(),
                       record_data_key(targetDid, recordId), &bytes);
    if (ds.ok()) {
        r.data.assign(bytes.begin(), bytes.end());
        r.dataSize = r.data.size();
    }
    return r;
}

std::vector<Record> LevelDbStorage::query_records(const std::string& targetDid,
                                                   const RecordsFilter& filter) {
    std::lock_guard<std::mutex> lock(mu_);
    std::vector<Record> out;
    const std::string prefix = "message|" + targetDid + "|";

    std::unique_ptr<leveldb::Iterator> it(db_->NewIterator(leveldb::ReadOptions()));
    for (it->Seek(prefix); it->Valid(); it->Next()) {
        const std::string key = it->key().ToString();
        if (key.rfind(prefix, 0) != 0) break;

        try {
            Record r = parse_record(it->value().ToString());
            if (r.deleted) continue;

            if (filter.schema && r.schema != *filter.schema) continue;
            if (filter.dataFormat && r.dataFormat != *filter.dataFormat) continue;
            if (filter.protocol && r.protocol != *filter.protocol) continue;
            if (filter.protocolPath && r.protocolPath != *filter.protocolPath) continue;
            if (filter.recipient && r.recipient != *filter.recipient) continue;
            if (filter.author && r.ownerDid != *filter.author) continue;
            if (filter.published && r.published != *filter.published) continue;

            out.push_back(std::move(r));
        } catch (...) {}
    }

    std::sort(out.begin(), out.end(),
              [](const Record& a, const Record& b) {
                  return a.dateCreated > b.dateCreated;
              });

    int offset = filter.offset.value_or(0);
    int limit = filter.limit.value_or(25);
    if (offset < 0) offset = 0;

    if (offset >= static_cast<int>(out.size())) return {};
    auto begin = out.begin() + offset;
    auto end = out.end();

    if (limit >= 0 && static_cast<int>(std::distance(begin, end)) > limit)
        end = begin + limit;

    return std::vector<Record>(begin, end);
}

bool LevelDbStorage::delete_record(const std::string& targetDid,
                                    const std::string& recordId,
                                    bool tombstone) {
    std::lock_guard<std::mutex> lock(mu_);
    if (tombstone) {
        std::string raw;
        auto s = db_->Get(leveldb::ReadOptions(),
                          record_meta_key(targetDid, recordId), &raw);
        if (!s.ok()) return false;

        try {
            auto r = parse_record(raw);
            r.deleted = true;
            r.dateModified = std::to_string(
                std::chrono::duration_cast<std::chrono::milliseconds>(
                    std::chrono::system_clock::now().time_since_epoch()
                ).count()
            );
            return db_->Put(leveldb::WriteOptions(),
                            record_meta_key(targetDid, recordId),
                            json_record(r)).ok();
        } catch (...) {
            return false;
        }
    }

    leveldb::WriteBatch batch;
    batch.Delete(record_meta_key(targetDid, recordId));
    batch.Delete(record_data_key(targetDid, recordId));
    return db_->Write(leveldb::WriteOptions(), &batch).ok();
}

std::string LevelDbStorage::append_event(const std::string& targetDid,
                                         const std::string& recordId,
                                         const std::string& eventType,
                                         const nlohmann::json& metadata) {
    std::lock_guard<std::mutex> lock(mu_);

    const auto now = std::chrono::duration_cast<std::chrono::microseconds>(
        std::chrono::system_clock::now().time_since_epoch()).count();

    std::string eventId = std::to_string(now);

    nlohmann::json j = {
        {"eventId", eventId},
        {"targetDid", targetDid},
        {"recordId", recordId},
        {"eventType", eventType},
        {"timestamp", now},
        {"metadata", metadata}
    };

    auto s = db_->Put(leveldb::WriteOptions(),
                      event_prefix(targetDid) + eventId,
                      j.dump());

    return s.ok() ? eventId : "";
}

std::vector<nlohmann::json> LevelDbStorage::get_events(
    const std::string& targetDid, int limit) {
    std::lock_guard<std::mutex> lock(mu_);
    std::vector<nlohmann::json> out;
    const std::string prefix = event_prefix(targetDid);

    std::unique_ptr<leveldb::Iterator> it(db_->NewIterator(leveldb::ReadOptions()));
    for (it->Seek(prefix); it->Valid(); it->Next()) {
        if (it->key().ToString().rfind(prefix, 0) != 0) break;
        try { out.push_back(nlohmann::json::parse(it->value().ToString())); }
        catch (...) {}
    }

    std::sort(out.begin(), out.end(),
              [](const auto& a, const auto& b) {
                  return a.value("timestamp", 0LL) > b.value("timestamp", 0LL);
              });

    if (limit > 0 && static_cast<int>(out.size()) > limit)
        out.resize(limit);

    return out;
}

} // namespace dwn


// ===== MILAN Blob store component (binary data in LevelDB) =====
namespace dwn {
static std::string milan_blob_prefix(const std::string& did, const std::string& id) { return "blob|" + did + "|" + id + "|"; }
static std::string milan_blob_key(const std::string& did, const std::string& id, uint32_t idx) {
    char b[16]; std::snprintf(b, sizeof(b), "%08u", idx);
    return milan_blob_prefix(did, id) + b;
}
static std::string milan_blobmeta_key(const std::string& did, const std::string& id) { return "blobmeta|" + did + "|" + id; }

bool LevelDbStorage::put_blob_chunk(const std::string& did, const std::string& id, uint32_t idx, const std::string& bytes) {
    std::lock_guard<std::mutex> lock(mu_);
    return db_->Put(leveldb::WriteOptions(), milan_blob_key(did, id, idx), bytes).ok();
}
std::optional<std::string> LevelDbStorage::get_blob_chunk(const std::string& did, const std::string& id, uint32_t idx) {
    std::lock_guard<std::mutex> lock(mu_);
    std::string v;
    if (!db_->Get(leveldb::ReadOptions(), milan_blob_key(did, id, idx), &v).ok()) return std::nullopt;
    return v;
}
bool LevelDbStorage::put_blob_meta(const std::string& did, const std::string& id, const nlohmann::json& meta) {
    std::lock_guard<std::mutex> lock(mu_);
    return db_->Put(leveldb::WriteOptions(), milan_blobmeta_key(did, id), meta.dump()).ok();
}
std::optional<nlohmann::json> LevelDbStorage::get_blob_meta(const std::string& did, const std::string& id) {
    std::lock_guard<std::mutex> lock(mu_);
    std::string v;
    if (!db_->Get(leveldb::ReadOptions(), milan_blobmeta_key(did, id), &v).ok()) return std::nullopt;
    try { return nlohmann::json::parse(v); } catch (...) { return std::nullopt; }
}
bool LevelDbStorage::delete_blob(const std::string& did, const std::string& id) {
    std::lock_guard<std::mutex> lock(mu_);
    leveldb::WriteBatch batch;
    const std::string p = milan_blob_prefix(did, id);
    std::unique_ptr<leveldb::Iterator> it(db_->NewIterator(leveldb::ReadOptions()));
    for (it->Seek(p); it->Valid(); it->Next()) {
        if (it->key().ToString().rfind(p, 0) != 0) break;
        batch.Delete(it->key());
    }
    batch.Delete(milan_blobmeta_key(did, id));
    return db_->Write(leveldb::WriteOptions(), &batch).ok();
}
uint64_t LevelDbStorage::tenant_blob_bytes(const std::string& did) {
    std::lock_guard<std::mutex> lock(mu_);
    uint64_t total = 0;
    const std::string p = "blobmeta|" + did + "|";
    std::unique_ptr<leveldb::Iterator> it(db_->NewIterator(leveldb::ReadOptions()));
    for (it->Seek(p); it->Valid(); it->Next()) {
        if (it->key().ToString().rfind(p, 0) != 0) break;
        try { total += nlohmann::json::parse(it->value().ToString()).value("size", 0ULL); } catch (...) {}
    }
    return total;
}
} // namespace dwn
