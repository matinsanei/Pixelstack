//! GraphQL custom scalar types.

use std::str::FromStr;

use async_graphql::*;

fn parse_decimal_str(raw: &str) -> Option<rust_decimal::Decimal> {
    let t = raw.trim();
    if t.is_empty() {
        return None;
    }
    rust_decimal::Decimal::from_str(t)
        .or_else(|_| rust_decimal::Decimal::from_scientific(t))
        .ok()
}

fn decimal_to_value(raw: &str) -> Value {
    let s = raw.trim();
    if let Ok(n) = s.parse::<f64>() {
        if n.is_finite() {
            let n = if n == 0.0 { 0.0 } else { n };
            if let Some(num) = serde_json::Number::from_f64(n) {
                return Value::Number(num);
            }
        }
    }
    Value::String(raw.to_string())
}

fn decimal_input_error<T: InputType>(scalar_name: &str, value: &Value) -> InputValueError<T> {
    InputValueError::custom(format!("Expected type \"{scalar_name}\", found {value}."))
        .with_extension(
            "exception",
            Value::Object({
                let mut m = async_graphql::indexmap::IndexMap::new();
                m.insert(
                    async_graphql::Name::new("code"),
                    Value::String("GraphQLError".to_string()),
                );
                m
            }),
        )
}

#[derive(Clone, Debug)]
pub struct GenDecimal(pub String);
#[Scalar(name = "Decimal")]
impl ScalarType for GenDecimal {
    fn parse(value: Value) -> InputValueResult<Self> {
        let raw = match &value {
            Value::String(s) => s.trim().to_string(),
            Value::Number(n) => n.to_string(),
            _ => return Err(decimal_input_error("Decimal", &value)),
        };
        if parse_decimal_str(&raw).is_none() {
            return Err(decimal_input_error("Decimal", &value));
        }
        Ok(GenDecimal(raw))
    }
    fn to_value(&self) -> Value {
        decimal_to_value(&self.0)
    }
}

#[derive(Clone, Debug)]
pub struct GenPositiveDecimal(pub String);
#[Scalar(name = "PositiveDecimal")]
impl ScalarType for GenPositiveDecimal {
    fn parse(value: Value) -> InputValueResult<Self> {
        let raw = match &value {
            Value::String(s) => s.trim().to_string(),
            Value::Number(n) => n.to_string(),
            _ => return Err(decimal_input_error("PositiveDecimal", &value)),
        };
        match parse_decimal_str(&raw) {
            Some(d) if d >= rust_decimal::Decimal::ZERO => Ok(GenPositiveDecimal(raw)),
            _ => Err(decimal_input_error("PositiveDecimal", &value)),
        }
    }
    fn to_value(&self) -> Value {
        decimal_to_value(&self.0)
    }
}
#[derive(Clone, Debug)]
pub struct GenPositiveInt(pub i32);
#[Scalar(name = "PositiveInt")]
impl ScalarType for GenPositiveInt {
    fn parse(value: Value) -> InputValueResult<Self> {
        match &value {
            Value::Number(n) => match n.as_i64() {
                Some(v) if v > 0 && v <= i32::MAX as i64 => Ok(GenPositiveInt(v as i32)),
                _ => Err(InputValueError::custom(format!("Expected type \"PositiveInt\", found {value}."))),
            },
            _ => Err(InputValueError::custom(format!("Expected type \"PositiveInt\", found {value}."))),
        }
    }
    fn to_value(&self) -> Value { Value::Number(self.0.into()) }
}

/// Format a `serde_json::Value` using Python `json.dumps` default separators
/// (`", "` and `": "`) so `JSONString` matches Saleor's serialized strings.
pub(crate) fn py_json_dumps(v: &serde_json::Value) -> String {
    match v {
        serde_json::Value::Null => "null".to_string(),
        serde_json::Value::Bool(b) => if *b { "true" } else { "false" }.to_string(),
        serde_json::Value::Number(n) => n.to_string(),
        serde_json::Value::String(s) => serde_json::to_string(s).unwrap_or_else(|_| "\"\"".to_string()),
        serde_json::Value::Array(arr) => {
            let inner: Vec<String> = arr.iter().map(py_json_dumps).collect();
            format!("[{}]", inner.join(", "))
        }
        serde_json::Value::Object(map) => {
            let inner: Vec<String> = map
                .iter()
                .map(|(k, val)| {
                    format!(
                        "{}: {}",
                        serde_json::to_string(k).unwrap_or_else(|_| "\"\"".to_string()),
                        py_json_dumps(val)
                    )
                })
                .collect();
            format!("{{{}}}", inner.join(", "))
        }
    }
}

// GenJSONString validates that the input is valid JSON (Saleor JSONString).
#[derive(Clone, Debug)]
pub struct GenJSONString(pub String);
#[Scalar(name = "JSONString")]
impl ScalarType for GenJSONString {
    fn parse(value: Value) -> InputValueResult<Self> {
        match &value {
            Value::String(s) => {
                if serde_json::from_str::<serde_json::Value>(s).is_ok() {
                    Ok(GenJSONString(s.clone()))
                } else {
                    Err(InputValueError::custom(format!("Expected type \"JSONString\", found {}.", value)).with_extension(
                        "exception",
                        Value::Object({
                            let mut m = async_graphql::indexmap::IndexMap::new();
                            m.insert(async_graphql::Name::new("code"), Value::String("GraphQLError".to_string()));
                            m
                        }),
                    ))
                }
            }
            Value::Number(n) => Ok(GenJSONString(n.to_string())),
            Value::Null => Ok(GenJSONString(String::new())),
            _ => Err(InputValueError::expected_type(value)),
        }
    }
    fn to_value(&self) -> Value {
        if let Ok(parsed) = serde_json::from_str::<serde_json::Value>(&self.0) {
            Value::String(py_json_dumps(&parsed))
        } else {
            Value::String(self.0.clone())
        }
    }
}

#[derive(Clone, Debug)]
pub struct GenWeightScalar(pub String);

#[Scalar(name = "WeightScalar")]
impl ScalarType for GenWeightScalar {
    fn parse(value: Value) -> InputValueResult<Self> {
        match &value {
            Value::String(s) => Ok(GenWeightScalar(s.clone())),
            Value::Number(n) => Ok(GenWeightScalar(n.to_string())),
            Value::Null => Ok(GenWeightScalar(String::new())),
            Value::Object(map) => {
                // Saleor `WeightScalar` also accepts `{value, unit}`.
                let v = match map.get("value") {
                    Some(Value::Number(n)) => n.to_string(),
                    Some(Value::String(s)) => s.clone(),
                    _ => return Err(InputValueError::custom("weight value is required")),
                };
                let unit = match map.get("unit") {
                    Some(Value::String(u)) => u.to_uppercase(),
                    Some(Value::Enum(u)) => u.as_str().to_uppercase(),
                    _ => "KG".to_string(),
                };
                Ok(GenWeightScalar(format!("{v} {unit}")))
            }
            _ => Err(InputValueError::expected_type(value)),
        }
    }
    fn to_value(&self) -> Value { Value::String(self.0.clone()) }
}
