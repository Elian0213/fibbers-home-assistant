// knip: a card or window registers itself, so nobody imports its class.
export default function withoutCards(options) {
  const { counters, issues } = options;
  for (const [file, found] of Object.entries(issues.exports)) {
    for (const [name, issue] of Object.entries(found)) {
      if (issue.symbolType === "class" && name.startsWith("Fibbers")) {
        delete found[name];
        counters.exports -= 1;
      }
    }
    if (!Object.keys(found).length) delete issues.exports[file];
  }
  return options;
}
