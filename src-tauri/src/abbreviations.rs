use std::collections::HashMap;
use std::sync::OnceLock;

static SYNONYMS: OnceLock<HashMap<&'static str, &'static [&'static str]>> = OnceLock::new();
static ABBREVS: OnceLock<HashMap<&'static str, &'static str>> = OnceLock::new();

fn synonyms_table() -> &'static HashMap<&'static str, &'static [&'static str]> {
    SYNONYMS.get_or_init(|| {
        let mut m: HashMap<&'static str, &'static [&'static str]> = HashMap::new();
        m.insert("benzene", &["benzol"]);
        m.insert("acetone", &["propanone", "dimethyl ketone", "butan-2-one"]);
        m.insert("asbestos", &["chrysotile", "amosite", "crocidolite"]);
        m.insert("formaldehyde", &["methanal", "formalin", "methanol"]);
        m.insert("chloroform", &["trichloromethane"]);
        m.insert("bleach", &["sodium hypochlorite"]);
        m.insert("ammonia", &["ammonium"]);
        m.insert("xylene", &["xylol", "dimethylbenzene"]);
        m.insert("toluene", &["methylbenzene", "toluol"]);
        m.insert("styrene", &["vinylbenzene", "ethenylbenzene"]);
        m.insert("mercury", &["quicksilver"]);
        m.insert("lead", &["plumbum"]);
        m.insert("silica", &["silicon dioxide", "quartz", "cristobalite"]);
        m.insert("isocyanate", &["mdi", "tdi", "hdi"]);
        m.insert("epoxy", &["epichlorohydrin"]);
        m.insert("vinyl", &["ethenyl"]);
        m.insert("methanol", &["methyl alcohol", "wood alcohol"]);
        m.insert("ethanol", &["ethyl alcohol", "grain alcohol"]);
        m.insert("propanol", &["propyl alcohol", "isopropanol"]);
        m.insert("butanol", &["butyl alcohol"]);
        m.insert("sulphuric", &["sulfuric"]);
        m.insert("sulphide", &["sulfide"]);
        m.insert("sulphur", &["sulfur"]);
        m
    })
}

fn abbrevs_table() -> &'static HashMap<&'static str, &'static str> {
    ABBREVS.get_or_init(|| {
        let mut m: HashMap<&'static str, &'static str> = HashMap::new();
        // HSE EH40 terminology
        m.insert("wel", "workplace exposure limit");
        m.insert("ltel", "long term exposure limit");
        m.insert("stel", "short term exposure limit");
        m.insert("bmgv", "biological monitoring guidance value");
        m.insert("twa", "time weighted average");
        m.insert("coshh", "control substances hazardous health");
        m.insert("acop", "approved code practice");
        m.insert("rpe", "respiratory protective equipment");
        m.insert("ppe", "personal protective equipment");
        m.insert("mdhs", "methods determination hazardous substances");
        m.insert("hse", "health safety executive");
        m.insert("ghs", "globally harmonized system");
        m.insert("clp", "classification labelling packaging");
        m.insert("sen", "sensitiser");
        m.insert("carc", "carcinogen");
        m.insert("sds", "safety data sheet");
        m
    })
}

/// Expand a query term into FTS5-compatible string.
pub fn expand_for_fts(query: &str) -> String {
    let tokens: Vec<&str> = query
        .split(|c: char| !c.is_alphanumeric())
        .filter(|t| t.len() >= 2)
        .collect();

    if tokens.is_empty() {
        return format!("\"{}\"", query);
    }

    let synonyms = synonyms_table();
    let abbrevs = abbrevs_table();

    let expanded: Vec<String> = tokens
        .iter()
        .map(|token| {
            let lower = token.to_lowercase();

            if lower.len() >= 3 {
                if let Some(&expanded) = abbrevs.get(lower.as_str()) {
                    return expanded
                        .split_whitespace()
                        .map(|w| format!("{}*", w))
                        .collect::<Vec<_>>()
                        .join(" AND ");
                }
            }

            if let Some(&synonyms_list) = synonyms.get(lower.as_str()) {
                let main = format!("{}*", token);
                let syn_terms: Vec<String> = synonyms_list
                    .iter()
                    .flat_map(|s| s.split_whitespace().map(|w| format!("{}*", w)))
                    .collect();
                let mut all = vec![main];
                all.extend(syn_terms);
                return format!("({})", all.join(" OR "));
            }

            format!("{}*", token)
        })
        .collect();

    expanded.join(" AND ")
}

pub fn list() -> Vec<(String, String)> {
    abbrevs_table()
        .iter()
        .map(|(k, v)| (k.to_string(), v.to_string()))
        .collect()
}
