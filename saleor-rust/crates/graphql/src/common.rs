//! Shared scalars & page type.

use async_graphql::*;

/// Saleor `Permission.code` is the `PermissionEnum` NAME
/// (`format_permissions_for_display` does
/// `PermissionEnum.get(f"{app_label}.{codename}")`), NOT the raw DB codename.
/// Map extracted verbatim from
/// `saleor-core/saleor/permission/enums.py`; unknown codenames fall back to
/// uppercased codename (Saleor's naming convention). The Dashboard gates every
/// sidebar section on these values (`MANAGE_PRODUCTS`, ...), so lowercase
/// codes hide the whole menu.
pub fn permission_enum_code(codename: &str) -> String {
    match codename {
        "handle_checkouts" => "HANDLE_CHECKOUTS",
        "handle_payments" => "HANDLE_PAYMENTS",
        "handle_taxes" => "HANDLE_TAXES",
        "impersonate_user" => "IMPERSONATE_USER",
        "manage_apps" => "MANAGE_APPS",
        "manage_channels" => "MANAGE_CHANNELS",
        "manage_checkouts" => "MANAGE_CHECKOUTS",
        "manage_customer_types_and_attributes" => "MANAGE_CUSTOMER_TYPES_AND_ATTRIBUTES",
        "manage_discounts" => "MANAGE_DISCOUNTS",
        "manage_gift_card" => "MANAGE_GIFT_CARD",
        "manage_menus" => "MANAGE_MENUS",
        "manage_observability" => "MANAGE_OBSERVABILITY",
        "manage_orders" => "MANAGE_ORDERS",
        "manage_orders_import" => "MANAGE_ORDERS_IMPORT",
        "manage_pages" => "MANAGE_PAGES",
        "manage_page_types_and_attributes" => "MANAGE_PAGE_TYPES_AND_ATTRIBUTES",
        "manage_plugins" => "MANAGE_PLUGINS",
        "manage_products" => "MANAGE_PRODUCTS",
        "manage_product_types_and_attributes" => "MANAGE_PRODUCT_TYPES_AND_ATTRIBUTES",
        "manage_settings" => "MANAGE_SETTINGS",
        "manage_shipping" => "MANAGE_SHIPPING",
        "manage_staff" => "MANAGE_STAFF",
        "manage_taxes" => "MANAGE_TAXES",
        "manage_translations" => "MANAGE_TRANSLATIONS",
        "manage_users" => "MANAGE_USERS",
        other => return other.to_uppercase(),
    }
    .to_string()
}

/// Convert a `PermissionEnum` variant to its canonical DB permission codename
/// (e.g. `PermissionEnum::MANAGEORDERS` -> `"manage_orders"`).
pub fn permission_enum_codename(p: crate::gen::PermissionEnum) -> &'static str {
    use crate::gen::PermissionEnum::*;
    match p {
        MANAGEUSERS => "manage_users",
        MANAGESTAFF => "manage_staff",
        IMPERSONATEUSER => "impersonate_user",
        MANAGEAPPS => "manage_apps",
        MANAGEOBSERVABILITY => "manage_observability",
        MANAGECHECKOUTS => "manage_checkouts",
        HANDLECHECKOUTS => "handle_checkouts",
        HANDLETAXES => "handle_taxes",
        MANAGETAXES => "manage_taxes",
        MANAGECHANNELS => "manage_channels",
        MANAGECUSTOMERTYPESANDATTRIBUTES => "manage_customer_types_and_attributes",
        MANAGEDISCOUNTS => "manage_discounts",
        MANAGEGIFTCARD => "manage_gift_card",
        MANAGEMENUS => "manage_menus",
        MANAGEORDERS => "manage_orders",
        MANAGEORDERSIMPORT => "manage_orders_import",
        MANAGEPAGES => "manage_pages",
        MANAGEPAGETYPESANDATTRIBUTES => "manage_page_types_and_attributes",
        HANDLEPAYMENTS => "handle_payments",
        MANAGEPLUGINS => "manage_plugins",
        MANAGEPRODUCTS => "manage_products",
        MANAGEPRODUCTTYPESANDATTRIBUTES => "manage_product_types_and_attributes",
        MANAGESHIPPING => "manage_shipping",
        MANAGESETTINGS => "manage_settings",
        MANAGETRANSLATIONS => "manage_translations",
    }
}

#[derive(SimpleObject, Clone)]
pub struct PageInfo {
    #[graphql(name = "hasNextPage")]
    pub has_next_page: bool,
    #[graphql(name = "hasPreviousPage")]
    pub has_previous_page: bool,
    #[graphql(name = "startCursor")]
    pub start_cursor: Option<String>,
    #[graphql(name = "endCursor")]
    pub end_cursor: Option<String>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "ReducedRate")]
pub struct GqlReducedRate {
    pub rate: f64,
    #[graphql(name = "rateType")]
    pub rate_type: String,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "VAT")]
pub struct GqlVat {
    #[graphql(name = "countryCode")]
    pub country_code: String,
    #[graphql(name = "standardRate")]
    pub standard_rate: Option<f64>,
    #[graphql(name = "reducedRates")]
    pub reduced_rates: Vec<GqlReducedRate>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "CountryDisplay", complex)]
pub struct GqlCountryDisplay { pub code: String, pub country: String }

#[ComplexObject]
impl GqlCountryDisplay {
    /// Deprecated in Saleor 3.x: always returns `null`.
    #[graphql(name = "vat")]
    async fn vat(&self) -> Option<GqlVat> {
        None
    }
}

/// Resolve an ISO 3166-1 alpha-2 country code to its English display name.
/// Falls back to the uppercased code for unknown codes.
pub fn country_name(code: &str) -> String {
    let upper = code.trim().to_ascii_uppercase();
    match upper.as_str() {
        "AD" => "Andorra", "AE" => "United Arab Emirates", "AF" => "Afghanistan",
        "AG" => "Antigua and Barbuda", "AI" => "Anguilla", "AL" => "Albania",
        "AM" => "Armenia", "AO" => "Angola", "AQ" => "Antarctica",
        "AR" => "Argentina", "AS" => "American Samoa", "AT" => "Austria",
        "AU" => "Australia", "AW" => "Aruba", "AX" => "Åland Islands",
        "AZ" => "Azerbaijan", "BA" => "Bosnia and Herzegovina", "BB" => "Barbados",
        "BD" => "Bangladesh", "BE" => "Belgium", "BF" => "Burkina Faso",
        "BG" => "Bulgaria", "BH" => "Bahrain", "BI" => "Burundi",
        "BJ" => "Benin", "BL" => "Saint Barthélemy", "BM" => "Bermuda",
        "BN" => "Brunei", "BO" => "Bolivia", "BQ" => "Caribbean Netherlands",
        "BR" => "Brazil", "BS" => "Bahamas", "BT" => "Bhutan",
        "BV" => "Bouvet Island", "BW" => "Botswana", "BY" => "Belarus",
        "BZ" => "Belize", "CA" => "Canada", "CC" => "Cocos (Keeling) Islands",
        "CD" => "Congo (the Democratic Republic of the)", "CF" => "Central African Republic",
        "CG" => "Congo", "CH" => "Switzerland", "CI" => "Côte d'Ivoire",
        "CK" => "Cook Islands", "CL" => "Chile", "CM" => "Cameroon",
        "CN" => "China", "CO" => "Colombia", "CR" => "Costa Rica",
        "CU" => "Cuba", "CV" => "Cabo Verde", "CW" => "Curaçao",
        "CX" => "Christmas Island", "CY" => "Cyprus", "CZ" => "Czechia",
        "DE" => "Germany", "DJ" => "Djibouti", "DK" => "Denmark",
        "DM" => "Dominica", "DO" => "Dominican Republic", "DZ" => "Algeria",
        "EC" => "Ecuador", "EE" => "Estonia", "EG" => "Egypt",
        "EH" => "Western Sahara", "ER" => "Eritrea", "ES" => "Spain",
        "ET" => "Ethiopia", "FI" => "Finland", "FJ" => "Fiji",
        "FK" => "Falkland Islands (Malvinas)", "FM" => "Micronesia", "FO" => "Faroe Islands",
        "FR" => "France", "GA" => "Gabon", "GB" => "United Kingdom",
        "GD" => "Grenada", "GE" => "Georgia", "GF" => "French Guiana",
        "GG" => "Guernsey", "GH" => "Ghana", "GI" => "Gibraltar",
        "GL" => "Greenland", "GM" => "Gambia", "GN" => "Guinea",
        "GP" => "Guadeloupe", "GQ" => "Equatorial Guinea", "GR" => "Greece",
        "GS" => "South Georgia and the South Sandwich Islands", "GT" => "Guatemala",
        "GU" => "Guam", "GW" => "Guinea-Bissau", "GY" => "Guyana",
        "HK" => "Hong Kong", "HM" => "Heard Island and McDonald Islands", "HN" => "Honduras",
        "HR" => "Croatia", "HT" => "Haiti", "HU" => "Hungary",
        "ID" => "Indonesia", "IE" => "Ireland", "IL" => "Israel",
        "IM" => "Isle of Man", "IN" => "India", "IO" => "British Indian Ocean Territory",
        "IQ" => "Iraq", "IR" => "Iran", "IS" => "Iceland",
        "IT" => "Italy", "JE" => "Jersey", "JM" => "Jamaica",
        "JO" => "Jordan", "JP" => "Japan", "KE" => "Kenya",
        "KG" => "Kyrgyzstan", "KH" => "Cambodia", "KI" => "Kiribati",
        "KM" => "Comoros", "KN" => "Saint Kitts and Nevis", "KP" => "North Korea",
        "KR" => "South Korea", "KW" => "Kuwait", "KY" => "Cayman Islands",
        "KZ" => "Kazakhstan", "LA" => "Laos", "LB" => "Lebanon",
        "LC" => "Saint Lucia", "LI" => "Liechtenstein", "LK" => "Sri Lanka",
        "LR" => "Liberia", "LS" => "Lesotho", "LT" => "Lithuania",
        "LU" => "Luxembourg", "LV" => "Latvia", "LY" => "Libya",
        "MA" => "Morocco", "MC" => "Monaco", "MD" => "Moldova",
        "ME" => "Montenegro", "MF" => "Saint Martin (French part)", "MG" => "Madagascar",
        "MH" => "Marshall Islands", "MK" => "North Macedonia", "ML" => "Mali",
        "MM" => "Myanmar", "MN" => "Mongolia", "MO" => "Macao",
        "MP" => "Northern Mariana Islands", "MQ" => "Martinique", "MR" => "Mauritania",
        "MS" => "Montserrat", "MT" => "Malta", "MU" => "Mauritius",
        "MV" => "Maldives", "MW" => "Malawi", "MX" => "Mexico",
        "MY" => "Malaysia", "MZ" => "Mozambique", "NA" => "Namibia",
        "NC" => "New Caledonia", "NE" => "Niger", "NF" => "Norfolk Island",
        "NG" => "Nigeria", "NI" => "Nicaragua", "NL" => "Netherlands",
        "NO" => "Norway", "NP" => "Nepal", "NR" => "Nauru",
        "NU" => "Niue", "NZ" => "New Zealand", "OM" => "Oman",
        "PA" => "Panama", "PE" => "Peru", "PF" => "French Polynesia",
        "PG" => "Papua New Guinea", "PH" => "Philippines", "PK" => "Pakistan",
        "PL" => "Poland", "PM" => "Saint Pierre and Miquelon", "PN" => "Pitcairn",
        "PR" => "Puerto Rico", "PS" => "Palestine, State of", "PT" => "Portugal",
        "PW" => "Palau", "PY" => "Paraguay", "QA" => "Qatar",
        "RE" => "Réunion", "RO" => "Romania", "RS" => "Serbia",
        "RU" => "Russia", "RW" => "Rwanda", "SA" => "Saudi Arabia",
        "SB" => "Solomon Islands", "SC" => "Seychelles", "SD" => "Sudan",
        "SE" => "Sweden", "SG" => "Singapore", "SH" => "Saint Helena, Ascension and Tristan da Cunha",
        "SI" => "Slovenia", "SJ" => "Svalbard and Jan Mayen", "SK" => "Slovakia",
        "SL" => "Sierra Leone", "SM" => "San Marino", "SN" => "Senegal",
        "SO" => "Somalia", "SR" => "Suriname", "SS" => "South Sudan",
        "ST" => "Sao Tome and Principe", "SV" => "El Salvador", "SX" => "Sint Maarten (Dutch part)",
        "SY" => "Syria", "SZ" => "Eswatini", "TC" => "Turks and Caicos Islands",
        "TD" => "Chad", "TF" => "French Southern Territories", "TG" => "Togo",
        "TH" => "Thailand", "TJ" => "Tajikistan", "TK" => "Tokelau",
        "TL" => "Timor-Leste", "TM" => "Turkmenistan", "TN" => "Tunisia",
        "TO" => "Tonga", "TR" => "Turkey", "TT" => "Trinidad and Tobago",
        "TV" => "Tuvalu", "TW" => "Taiwan", "TZ" => "Tanzania",
        "UA" => "Ukraine", "UG" => "Uganda", "UM" => "United States Minor Outlying Islands",
        "US" => "United States", "UY" => "Uruguay", "UZ" => "Uzbekistan",
        "VA" => "Holy See", "VC" => "Saint Vincent and the Grenadines", "VE" => "Venezuela",
        "VG" => "Virgin Islands (British)", "VI" => "Virgin Islands (U.S.)", "VN" => "Vietnam",
        "VU" => "Vanuatu", "WF" => "Wallis and Futuna", "WS" => "Samoa",
        "YE" => "Yemen", "YT" => "Mayotte", "ZA" => "South Africa",
        "ZM" => "Zambia", "ZW" => "Zimbabwe",
        _ => return upper,
    }
    .to_string()
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "StockSettings")]
pub struct GqlStockSettings {
    #[graphql(name = "allocationStrategy")]
    pub allocation_strategy: String,
}

#[derive(SimpleObject, Clone)]
pub struct Money {
    pub amount: f64,
    pub currency: String,
    #[graphql(name = "fractionDigits")]
    pub fraction_digits: Option<i32>,
}

impl From<saleor_rustify_core::money::Money> for Money {
    fn from(m: saleor_rustify_core::money::Money) -> Self {
        Self { amount: m.amount.to_string().parse::<f64>().unwrap_or(0.0), currency: m.currency, fraction_digits: None }
    }
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "MetadataItem")]
pub struct MetadataItem { pub key: String, pub value: String }

#[derive(InputObject, Clone, Debug)]
pub struct MetadataInput {
    pub key: String,
    pub value: String,
}

/// `metadata` JSON (`JsonBinary` dict) → `[MetadataItem]`. Saleor stores
/// metadata as a JSON object; empty/missing → `[]`.
pub fn json_to_metadata_items(v: &serde_json::Value) -> Vec<MetadataItem> {
    let mut items: Vec<MetadataItem> = v
        .as_object()
        .map(|m| {
            m.iter()
                .map(|(k, val)| MetadataItem {
                    key: k.clone(),
                    value: val
                        .as_str()
                        .map(|s| s.to_string())
                        .unwrap_or_else(|| val.to_string()),
                })
                .collect()
        })
        .unwrap_or_default();
    items.sort_by(|a, b| a.key.cmp(&b.key));
    items
}

const UNIDECODE_LATIN: [&str; 432] = [
    " ", "!", "C/", "PS", "$?", "Y=", "|", "SS", "\"", "(c)", "a", "<<", "!", "", "(r)", "-",
    "deg", "+-", "2", "3", "'", "u", "P", "*", ",", "1", "o", ">>", "1/4", "1/2", "3/4", "?",
    "A", "A", "A", "A", "A", "A", "AE", "C", "E", "E", "E", "E", "I", "I", "I", "I",
    "D", "N", "O", "O", "O", "O", "O", "x", "O", "U", "U", "U", "U", "Y", "Th", "ss",
    "a", "a", "a", "a", "a", "a", "ae", "c", "e", "e", "e", "e", "i", "i", "i", "i",
    "d", "n", "o", "o", "o", "o", "o", "/", "o", "u", "u", "u", "u", "y", "th", "y",
    "A", "a", "A", "a", "A", "a", "C", "c", "C", "c", "C", "c", "C", "c", "D", "d",
    "D", "d", "E", "e", "E", "e", "E", "e", "E", "e", "E", "e", "G", "g", "G", "g",
    "G", "g", "G", "g", "H", "h", "H", "h", "I", "i", "I", "i", "I", "i", "I", "i",
    "I", "i", "IJ", "ij", "J", "j", "K", "k", "k", "L", "l", "L", "l", "L", "l", "L",
    "l", "L", "l", "N", "n", "N", "n", "N", "n", "'n", "ng", "NG", "O", "o", "O", "o",
    "O", "o", "OE", "oe", "R", "r", "R", "r", "R", "r", "S", "s", "S", "s", "S", "s",
    "S", "s", "T", "t", "T", "t", "T", "t", "U", "u", "U", "u", "U", "u", "U", "u",
    "U", "u", "U", "u", "W", "w", "Y", "y", "Y", "Z", "z", "Z", "z", "Z", "z", "s",
    "b", "B", "B", "b", "6", "6", "O", "C", "c", "D", "D", "D", "d", "d", "3", "@",
    "E", "F", "f", "G", "G", "hv", "I", "I", "K", "k", "l", "l", "W", "N", "n", "O",
    "O", "o", "OI", "oi", "P", "p", "YR", "2", "2", "SH", "sh", "t", "T", "t", "T", "U",
    "u", "Y", "V", "Y", "y", "Z", "z", "ZH", "ZH", "zh", "zh", "2", "5", "5", "ts", "w",
    "|", "||", "|=", "!", "DZ", "Dz", "dz", "LJ", "Lj", "lj", "NJ", "Nj", "nj", "A", "a", "I",
    "i", "O", "o", "U", "u", "U", "u", "U", "u", "U", "u", "U", "u", "@", "A", "a",
    "A", "a", "AE", "ae", "G", "g", "G", "g", "K", "k", "O", "o", "O", "o", "ZH", "zh",
    "j", "DZ", "Dz", "dz", "G", "g", "HV", "W", "N", "n", "A", "a", "AE", "ae", "O", "o",
    "A", "a", "A", "a", "E", "e", "E", "e", "I", "i", "I", "i", "O", "o", "O", "o",
    "R", "r", "R", "r", "U", "u", "U", "u", "S", "s", "T", "t", "Y", "y", "H", "h",
    "N", "d", "OU", "ou", "Z", "z", "A", "a", "E", "e", "O", "o", "O", "o", "O", "o",
    "O", "o", "Y", "y", "l", "n", "t", "j", "db", "qp", "A", "C", "c", "L", "T", "s",
    "z", "", "", "B", "U", "^", "E", "e", "J", "j", "q", "q", "R", "r", "Y", "y",
];

const UNIDECODE_GREEK: [&str; 144] = [
    "", "", "", "", "'", ",", "", "", "", "", "", "", "", "", "?", "",
    "", "", "", "", "", "", "A", ";", "E", "E", "I", "", "O", "", "U", "O",
    "I", "A", "B", "G", "D", "E", "Z", "E", "Th", "I", "K", "L", "M", "N", "Ks", "O",
    "P", "R", "", "S", "T", "U", "Ph", "Kh", "Ps", "O", "I", "U", "a", "e", "e", "i",
    "u", "a", "b", "g", "d", "e", "z", "e", "th", "i", "k", "l", "m", "n", "x", "o",
    "p", "r", "s", "s", "t", "u", "ph", "kh", "ps", "o", "i", "u", "o", "u", "o", "",
    "b", "th", "U", "U", "U", "ph", "p", "&", "", "", "St", "st", "W", "w", "Q", "q",
    "Sp", "sp", "Sh", "sh", "F", "f", "Kh", "kh", "H", "h", "G", "g", "CH", "ch", "Ti", "ti",
    "k", "r", "c", "j", "", "", "", "", "", "", "", "", "", "", "", "[?] ",
];

const UNIDECODE_CYRILLIC: [&str; 256] = [
    "Ie", "Io", "Dj", "Gj", "E", "Dz", "I", "Yi", "J", "Lj", "Nj", "Tsh", "Kj", "I", "U", "Dzh",
    "A", "B", "V", "G", "D", "E", "Zh", "Z", "I", "I", "K", "L", "M", "N", "O", "P",
    "R", "S", "T", "U", "F", "Kh", "Ts", "Ch", "Sh", "Shch", "", "Y", "'", "E", "Iu", "Ia",
    "a", "b", "v", "g", "d", "e", "zh", "z", "i", "i", "k", "l", "m", "n", "o", "p",
    "r", "s", "t", "u", "f", "kh", "ts", "ch", "sh", "shch", "", "y", "'", "e", "iu", "ia",
    "ie", "io", "dj", "gj", "ie", "dz", "i", "yi", "j", "lj", "nj", "tsh", "kj", "i", "u", "dzh",
    "O", "o", "E", "e", "Ie", "ie", "E", "e", "Ie", "ie", "O", "o", "Io", "io", "Ks", "ks",
    "Ps", "ps", "F", "f", "Y", "y", "Y", "y", "u", "u", "O", "o", "O", "o", "Ot", "ot",
    "Q", "q", "*1000*", "", "", "", "", "", "*100.000*", "*1.000.000*", "", "", "\"", "\"", "R'", "r'",
    "G'", "g'", "G'", "g'", "G'", "g'", "Zh'", "zh'", "Z'", "z'", "K'", "k'", "K'", "k'", "K'", "k'",
    "K'", "k'", "N'", "n'", "Ng", "ng", "P'", "p'", "Kh", "kh", "S'", "s'", "T'", "t'", "U", "u",
    "U'", "u'", "Kh'", "kh'", "Tts", "tts", "Ch'", "ch'", "Ch'", "ch'", "H", "h", "Ch", "ch", "Ch'", "ch'",
    "`", "Zh", "zh", "K'", "k'", "", "", "N'", "n'", "", "", "Ch", "ch", "", "", "",
    "a", "a", "A", "a", "Ae", "ae", "Ie", "ie", "@", "@", "@", "@", "Zh", "zh", "Z", "z",
    "Dz", "dz", "I", "i", "I", "i", "O", "o", "O", "o", "O", "o", "E", "e", "U", "u",
    "U", "u", "U", "u", "Ch", "ch", "", "", "Y", "y", "", "", "", "", "", "[?] ",
];

const UNIDECODE_LATIN_EXT: [&str; 256] = [
    "A", "a", "B", "b", "B", "b", "B", "b", "C", "c", "D", "d", "D", "d", "D", "d",
    "D", "d", "D", "d", "E", "e", "E", "e", "E", "e", "E", "e", "E", "e", "F", "f",
    "G", "g", "H", "h", "H", "h", "H", "h", "H", "h", "H", "h", "I", "i", "I", "i",
    "K", "k", "K", "k", "K", "k", "L", "l", "L", "l", "L", "l", "L", "l", "M", "m",
    "M", "m", "M", "m", "N", "n", "N", "n", "N", "n", "N", "n", "O", "o", "O", "o",
    "O", "o", "O", "o", "P", "p", "P", "p", "R", "r", "R", "r", "R", "r", "R", "r",
    "S", "s", "S", "s", "S", "s", "S", "s", "S", "s", "T", "t", "T", "t", "T", "t",
    "T", "t", "U", "u", "U", "u", "U", "u", "U", "u", "U", "u", "V", "v", "V", "v",
    "W", "w", "W", "w", "W", "w", "W", "w", "W", "w", "X", "x", "X", "x", "Y", "y",
    "Z", "z", "Z", "z", "Z", "z", "h", "t", "w", "y", "a", "s", "s", "s", "Ss", "d",
    "A", "a", "A", "a", "A", "a", "A", "a", "A", "a", "A", "a", "A", "a", "A", "a",
    "A", "a", "A", "a", "A", "a", "A", "a", "E", "e", "E", "e", "E", "e", "E", "e",
    "E", "e", "E", "e", "E", "e", "E", "e", "I", "i", "I", "i", "O", "o", "O", "o",
    "O", "o", "O", "o", "O", "o", "O", "o", "O", "o", "O", "o", "O", "o", "O", "o",
    "O", "o", "O", "o", "U", "u", "U", "u", "U", "u", "U", "u", "U", "u", "U", "u",
    "U", "u", "Y", "y", "Y", "y", "Y", "y", "Y", "y", "", "", "", "", "", "[?] ",
];

const UNIDECODE_HIRAGANA: [&str; 96] = [
    "", "a", "a", "i", "i", "u", "u", "e", "e", "o", "o", "ka", "ga", "ki", "gi", "ku",
    "gu", "ke", "ge", "ko", "go", "sa", "za", "si", "zi", "su", "zu", "se", "ze", "so", "zo", "ta",
    "da", "ti", "di", "tu", "tu", "du", "te", "de", "to", "do", "na", "ni", "nu", "ne", "no", "ha",
    "ba", "pa", "hi", "bi", "pi", "hu", "bu", "pu", "he", "be", "pe", "ho", "bo", "po", "ma", "mi",
    "mu", "me", "mo", "ya", "ya", "yu", "yu", "yo", "yo", "ra", "ri", "ru", "re", "ro", "wa", "wa",
    "wi", "we", "wo", "n", "vu", "", "", "", "", "", "", "", "", "\"", "\"", "",
];

const UNIDECODE_KATAKANA: [&str; 96] = [
    "", "a", "a", "i", "i", "u", "u", "e", "e", "o", "o", "ka", "ga", "ki", "gi", "ku",
    "gu", "ke", "ge", "ko", "go", "sa", "za", "si", "zi", "su", "zu", "se", "ze", "so", "zo", "ta",
    "da", "ti", "di", "tu", "tu", "du", "te", "de", "to", "do", "na", "ni", "nu", "ne", "no", "ha",
    "ba", "pa", "hi", "bi", "pi", "hu", "bu", "pu", "he", "be", "pe", "ho", "bo", "po", "ma", "mi",
    "mu", "me", "mo", "ya", "ya", "yu", "yu", "yo", "yo", "ra", "ri", "ru", "re", "ro", "wa", "wa",
    "wi", "we", "wo", "n", "vu", "ka", "ke", "va", "vi", "ve", "vo", "", "", "\"", "\"", "[?] ",
];

const UNIDECODE_FULLWIDTH: [&str; 96] = [
    "", "!", "\"", "#", "$", "%", "&", "'", "(", ")", "*", "+", ",", "-", ".", "/",
    "0", "1", "2", "3", "4", "5", "6", "7", "8", "9", ":", ";", "<", "=", ">", "?",
    "@", "A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M", "N", "O",
    "P", "Q", "R", "S", "T", "U", "V", "W", "X", "Y", "Z", "[", "\\", "]", "^", "_",
    "`", "a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "l", "m", "n", "o",
    "p", "q", "r", "s", "t", "u", "v", "w", "x", "y", "z", "{", "|", "}", "~", "",
];

/// Pure-Rust Unicode-to-ASCII transliteration matching `text_unidecode`
/// (Saleor uses the same library). Runs without spawning `python3` so it
/// works identically in minimal runtime images (`busybox:glibc`).
pub fn unidecode(s: &str) -> String {
    if s.is_ascii() {
        return s.to_string();
    }
    let mut out = String::with_capacity(s.len());
    for c in s.chars() {
        if c.is_ascii() {
            out.push(c);
            continue;
        }
        let cp = c as u32;
        let mapped: Option<&str> = match cp {
            0x00A0..=0x024F => Some(UNIDECODE_LATIN[(cp - 0x00A0) as usize]),
            0x0370..=0x03FF => Some(UNIDECODE_GREEK[(cp - 0x0370) as usize]),
            0x0400..=0x04FF => Some(UNIDECODE_CYRILLIC[(cp - 0x0400) as usize]),
            0x1E00..=0x1EFF => Some(UNIDECODE_LATIN_EXT[(cp - 0x1E00) as usize]),
            0x2010..=0x2015 => Some("-"),
            0x2018 | 0x2019 => Some("'"),
            0x201C | 0x201D => Some("\""),
            0x2026 => Some("..."),
            0x3000 => Some(" "),
            0x3001 => Some(","),
            0x3002 => Some("."),
            0x3040..=0x309F => Some(UNIDECODE_HIRAGANA[(cp - 0x3040) as usize]),
            0x30A0..=0x30FF => Some(UNIDECODE_KATAKANA[(cp - 0x30A0) as usize]),
            0xFF00..=0xFF5F => Some(UNIDECODE_FULLWIDTH[(cp - 0xFF00) as usize]),
            _ => None,
        };
        if let Some(m) = mapped {
            out.push_str(m);
        } else {
            out.push(c);
        }
    }
    out
}

/// Saleor-style slugify (unidecode + Django slugify with `allow_unicode=False`).
pub fn slugify(s: &str) -> String {
    let s = unidecode(s).to_lowercase();
    let mut filtered = String::new();
    for c in s.chars() {
        if c.is_ascii_alphanumeric() || c == '_' || c == '-' || c.is_ascii_whitespace() {
            filtered.push(c);
        }
    }
    let mut out = String::new();
    let mut prev_dash = false;
    for c in filtered.chars() {
        if c == '-' || c.is_whitespace() {
            if !prev_dash {
                out.push('-');
            }
            prev_dash = true;
        } else {
            out.push(c);
            prev_dash = false;
        }
    }
    let out = out.trim_matches(|c| c == '-' || c == '_').to_string();
    if out.is_empty() { "-".to_string() } else { out }
}

/// Merge `[{key, value}]` inputs into a metadata JSON object (upsert by key).
pub fn merge_metadata(base: &serde_json::Value, inputs: &[MetadataInput]) -> serde_json::Value {
    let mut map = base.as_object().cloned().unwrap_or_default();
    for i in inputs {
        map.insert(i.key.clone(), serde_json::Value::String(i.value.clone()));
    }
    serde_json::Value::Object(map)
}

#[derive(SimpleObject, Clone)]
pub struct GqlError {
    pub field: Option<String>,
    pub message: String,
    pub code: String,
}

pub fn to_gql_errors(err: String) -> Vec<GqlError> {
    vec![GqlError { field: None, message: err, code: "UNKNOWN".into() }]
}

pub fn encode_cursor(i: usize) -> String {
    use base64::Engine;
    base64::engine::general_purpose::STANDARD.encode(format!("cursor:{i}"))
}
/// Public media URL. Browsers resolve relative URLs against the DASHBOARD
/// origin (:80), not the API (:8000) — so the default is absolute.
/// Base comes from `crate::storage::public_base()`: S3 custom domain when
/// object storage is on, else `SALEOR_MEDIA_URL`, else localhost.
pub fn media_url(path: &str) -> String {
    if path.starts_with("http://") || path.starts_with("https://") {
        return path.to_string();
    }
    let base = crate::storage::public_base();
    format!("{}/{}", base.trim_end_matches('/'), encode_url_path(path.trim_start_matches('/')))
}

/// Percent-encode the characters that would change the meaning of a URL path
/// (`#` fragment, `?` query, `%` escape) and leave everything else, including
/// `/` and non-ASCII, as it is. Keys stored before sanitisation still resolve.
fn encode_url_path(path: &str) -> String {
    let mut out = String::with_capacity(path.len());
    for c in path.chars() {
        match c {
            '#' | '?' | '%' | '"' | '<' | '>' | '\\' | '|' | '{' | '}' | '^' | '[' | ']'
            | '`' | ' ' => out.push_str(&format!("%{:02X}", c as u32)),
            _ => out.push(c),
        }
    }
    out
}

pub fn decode_cursor(s: &str) -> Option<usize> {
    use base64::Engine;
    let b = base64::engine::general_purpose::STANDARD.decode(s).ok()?;
    let t = String::from_utf8(b).ok()?;
    t.strip_prefix("cursor:")?.parse().ok()
}

/// Relay slice window using 1-based cursor indices (`encode_cursor(idx + 1)`).
/// Returns `(start, end, has_previous_page, has_next_page)` so both forward
/// (`first`/`after`) and backward (`last`/`before`) walks terminate cleanly.
pub fn page_window(
    total: usize,
    first: Option<i32>,
    after: Option<&str>,
    last: Option<i32>,
    before: Option<&str>,
    max_limit: i32,
) -> (usize, usize, bool, bool) {
    if last.is_some() || (first.is_none() && before.is_some()) {
        let end = before
            .and_then(decode_cursor)
            .map(|c| c.saturating_sub(1))
            .unwrap_or(total)
            .min(total);
        let lim = last.unwrap_or(20).clamp(1, max_limit) as usize;
        let start = end.saturating_sub(lim);
        (start, end, start > 0, end < total)
    } else {
        let start = after.and_then(decode_cursor).unwrap_or(0).min(total);
        let lim = first.unwrap_or(20).clamp(1, max_limit) as usize;
        let end = (start + lim).min(total);
        (start, end, start > 0, end < total)
    }
}

/// Saleor global ID: base64(`Type:pk`), e.g. `UHJvZHVjdDoyOA==`.
/// We mint these on every object id so dashboard round-trips carry their
/// type (required for `updateMetadata` and all ID-taking writes).
pub fn gid(typename: &str, pk: impl std::fmt::Display) -> String {
    use base64::Engine;
    base64::engine::general_purpose::STANDARD.encode(format!("{typename}:{pk}"))
}

/// Split a global ID into `(Type, raw_pk)`; plain ints/UUIDs return None.
pub fn split_gid(s: &str) -> Option<(String, String)> {
    use base64::Engine;
    let b = base64::engine::general_purpose::STANDARD.decode(s.trim()).ok()?;
    let t = String::from_utf8(b).ok()?;
    let (ty, pk) = t.split_once(':')?;
    if ty.is_empty() || pk.is_empty() || ty.contains(|c: char| !c.is_alphanumeric()) {
        return None;
    }
    Some((ty.to_string(), pk.to_string()))
}

/// Lenient ID split: global IDs, legacy raw `Type:pk` mintings (Shop:1,
/// Channel:5 — predating the global-ID migration), but never bare ints
/// (typeless ids would risk writing the wrong table).
pub fn split_gid_or_raw(s: &str) -> Option<(String, String)> {
    if let Some(t) = split_gid(s) {
        return Some(t);
    }
    let s = s.trim();
    let (ty, pk) = s.split_once(':')?;
    if ty.is_empty() || pk.is_empty() || ty.contains(|c: char| !c.is_alphanumeric()) {
        return None;
    }
    Some((ty.to_string(), pk.to_string()))
}

/// Undo one layer of accidental double-encoding (`base64("User:<global>")`,
/// seen live from dashboard round-trips of old-cached ids). Returns the
/// inner `(Type, pk)` when the raw part itself decodes to one.
pub fn unsplit_double(raw: &str) -> Option<(String, String)> {
    split_gid(raw)
}

/// Django `PermissionDenied` GraphQL error shape:
/// message `To access this path, you need one of the following permissions: ...`
/// and `extensions.exception.code = "PermissionDenied"`.
pub fn permission_denied(codenames: &[&str]) -> Error {
    let message = if codenames.is_empty() {
        "You do not have permission to perform this action".to_string()
    } else {
        let names: Vec<String> = codenames
            .iter()
            .map(|c| permission_enum_code(c))
            .collect();
        format!(
            "To access this path, you need one of the following permissions: {}",
            names.join(", ")
        )
    };
    use async_graphql::{ErrorExtensions, Name, Value};
    (&message).extend_with(|_, ext| {
        let mut exc = async_graphql::indexmap::IndexMap::<Name, Value>::new();
        exc.insert(
            Name::new("code"),
            Value::String("PermissionDenied".to_string()),
        );
        ext.set("exception", Value::Object(exc));
    })
}

/// Django `PermissionDenied` with a custom message and the
/// `extensions.exception.code = "PermissionDenied"` shape.
pub fn permission_denied_msg(message: &str) -> Error {
    use async_graphql::{ErrorExtensions, Name, Value};
    Error::new(message).extend_with(|_, ext| {
        let mut exc = async_graphql::indexmap::IndexMap::<Name, Value>::new();
        exc.insert(Name::new("code"), Value::String("PermissionDenied".to_string()));
        ext.set("exception", Value::Object(exc));
    })
}

/// Django `GraphQLError` GraphQL error shape:
/// message and `extensions.exception.code = "GraphQLError"`.
pub fn graphql_error(message: &str) -> Error {
    use async_graphql::{ErrorExtensions, Name, Value};
    message.extend_with(|_, ext| {
        let mut exc = async_graphql::indexmap::IndexMap::<Name, Value>::new();
        exc.insert(Name::new("code"), Value::String("GraphQLError".to_string()));
        ext.set("exception", Value::Object(exc));
    })
}

/// Parse a UUID-typed ID: plain UUID or global (`T3JkZXI6...`, including one
/// layer of accidental double-encoding).
pub fn parse_uuid_gid(s: &str) -> Option<uuid::Uuid> {
    let s = s.trim();
    if let Ok(u) = s.parse::<uuid::Uuid>() {
        return Some(u);
    }
    let (_, pk) = split_gid(s)?;
    if let Ok(u) = pk.parse::<uuid::Uuid>() {
        return Some(u);
    }
    let (_, inner_pk) = unsplit_double(&pk)?;
    inner_pk.parse::<uuid::Uuid>().ok()
}

/// GraphQL `Date` scalar matching Saleor upstream SDL (`YYYY-MM-DD` or RFC3339).
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct GqlDate(pub String);

impl GqlDate {
    pub fn as_str(&self) -> &str {
        self.0.as_str()
    }

    pub fn to_start_utc(&self) -> Option<chrono::DateTime<chrono::Utc>> {
        chrono::NaiveDate::parse_from_str(self.0.trim(), "%Y-%m-%d")
            .ok()
            .and_then(|d| d.and_hms_opt(0, 0, 0))
            .map(|n| chrono::DateTime::<chrono::Utc>::from_naive_utc_and_offset(n, chrono::Utc))
            .or_else(|| {
                chrono::DateTime::parse_from_rfc3339(self.0.trim())
                    .ok()
                    .map(|d| d.with_timezone(&chrono::Utc))
            })
    }

    pub fn to_end_utc(&self) -> Option<chrono::DateTime<chrono::Utc>> {
        chrono::NaiveDate::parse_from_str(self.0.trim(), "%Y-%m-%d")
            .ok()
            .and_then(|d| d.and_hms_micro_opt(23, 59, 59, 999_999))
            .map(|n| chrono::DateTime::<chrono::Utc>::from_naive_utc_and_offset(n, chrono::Utc))
            .or_else(|| {
                chrono::DateTime::parse_from_rfc3339(self.0.trim())
                    .ok()
                    .map(|d| d.with_timezone(&chrono::Utc))
            })
    }
}

#[async_graphql::Scalar(name = "Date")]
impl async_graphql::ScalarType for GqlDate {
    fn parse(value: async_graphql::Value) -> async_graphql::InputValueResult<Self> {
        match value {
            async_graphql::Value::String(s) => Ok(GqlDate(s)),
            _ => Err(async_graphql::InputValueError::expected_type(value)),
        }
    }

    fn to_value(&self) -> async_graphql::Value {
        async_graphql::Value::String(self.0.clone())
    }
}

/// GraphQL `Metadata` scalar (`Map<String, String>` matching Saleor upstream SDL).
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct GqlMetadata(pub std::collections::BTreeMap<String, String>);

#[async_graphql::Scalar(name = "Metadata")]
impl async_graphql::ScalarType for GqlMetadata {
    fn parse(value: async_graphql::Value) -> async_graphql::InputValueResult<Self> {
        match value {
            async_graphql::Value::Object(map) => {
                let mut out = std::collections::BTreeMap::new();
                for (k, v) in map {
                    let s = match v {
                        async_graphql::Value::String(s) => s,
                        other => other.to_string(),
                    };
                    out.insert(k.to_string(), s);
                }
                Ok(GqlMetadata(out))
            }
            _ => Err(async_graphql::InputValueError::expected_type(value)),
        }
    }

    fn to_value(&self) -> async_graphql::Value {
        let mut map = async_graphql::indexmap::IndexMap::new();
        for (k, v) in &self.0 {
            map.insert(async_graphql::Name::new(k), async_graphql::Value::String(v.clone()));
        }
        async_graphql::Value::Object(map)
    }
}

pub fn meta_get(items: &[MetadataItem], key: &str) -> Option<String> {
    items.iter().find(|m| m.key == key).map(|m| m.value.clone())
}

pub fn meta_map(items: &[MetadataItem], keys: Option<Vec<String>>) -> Option<GqlMetadata> {
    let mut out = std::collections::BTreeMap::new();
    match keys {
        Some(ks) => {
            for k in ks {
                if let Some(v) = items.iter().find(|m| m.key == k) {
                    out.insert(k, v.value.clone());
                }
            }
        }
        None => {
            for m in items {
                out.insert(m.key.clone(), m.value.clone());
            }
        }
    }
    Some(GqlMetadata(out))
}

/// Infer a canonical Saleor error code from a DB/resolver error message.
/// Keeps error payloads structured instead of returning `code: None`.
pub fn infer_error_code(message: &str) -> &'static str {
    let m = message.to_lowercase();
    if m.contains("not found")
        || m.contains("did not found")
        || m.contains("does not exist")
        || m.contains("vanished")
        || m.contains("couldn't resolve")
    {
        "NOT_FOUND"
    } else if m.contains("insufficient stock") {
        "INSUFFICIENT_STOCK"
    } else if m.contains("already exists") || m.contains("duplicate") || m.contains("unique") {
        "UNIQUE"
    } else if m.contains("cannot refund") {
        "CANNOT_REFUND"
    } else if m.contains("cannot cancel") {
        "CANNOT_CANCEL"
    } else if m.contains("cannot fulfill") {
        "CANNOT_FULFILL"
    } else if m.contains("is required") {
        "REQUIRED"
    } else {
        "INVALID"
    }
}

pub fn infer_error_field(message: &str) -> Option<String> {
    let m = message.to_lowercase();
    if m.contains("slug") && (m.contains("already exists") || m.contains("duplicate") || m.contains("unique")) {
        Some("slug".to_string())
    } else if m.contains("sku") && (m.contains("already exists") || m.contains("duplicate") || m.contains("unique")) {
        Some("sku".to_string())
    } else if m.contains("email") && (m.contains("already exists") || m.contains("invalid") || m.contains("required")) {
        Some("email".to_string())
    } else if m.contains("insufficient stock") {
        Some("quantity".to_string())
    } else if m.contains("not found") || m.contains("does not exist") || m.contains("couldn't resolve") {
        Some("id".to_string())
    } else {
        None
    }
}

pub fn infer_product_error_code(message: &str) -> crate::gen::ProductErrorCode {
    use crate::gen::ProductErrorCode;
    let m = message.to_lowercase();
    if m.contains("not found") || m.contains("does not exist") || m.contains("vanished") {
        ProductErrorCode::NOTFOUND
    } else if m.contains("preorder") {
        ProductErrorCode::PREORDERVARIANTCANNOTBEDEACTIVATED
    } else if m.contains("already exists") || m.contains("duplicate") || m.contains("unique") {
        ProductErrorCode::UNIQUE
    } else if m.contains("is required") {
        ProductErrorCode::REQUIRED
    } else {
        ProductErrorCode::INVALID
    }
}
