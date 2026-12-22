// milan-fixer selftest sample (temporary, never part of MILAN)
function countActive(list) {
  const total = list.filter(function (x) { return x.active; }).length;
  if (total > 0) {
    console.log("active: " + total);
  }
  return total;
}
module.exports = { countActive };
