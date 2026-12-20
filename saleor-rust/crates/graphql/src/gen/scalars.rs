//! GraphQL custom scalar types.

use async_graphql::*;

macro_rules! gen_string_scalar {
    ($rust:ident, $gql:literal) => {
        #[derive(Clone, Debug)]
        pub struct $rust(pub String);
        #[Scalar(name = $gql)]
        impl ScalarType for $rust {
            fn parse(value: Value) -> InputValueResult<Self> {
                match &value { Value::String(s) => Ok($rust(s.clone())), Value::Number(n) => Ok($rust(n.to_string())), Value::Null => Ok($rust(String::new())), _ => Err(InputValueError::expected_type(value)), }
            }
            fn to_value(&self) -> Value { Value::String(self.0.clone()) }
        }
    };
}

gen_string_scalar!(GenDecimal, "Decimal");
gen_string_scalar!(GenPositiveDecimal, "PositiveDecimal");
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
    fn to_value(&self) -> Value { Value::String(self.0.clone()) }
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
                    _ => "KG".to_string(),
                };
                Ok(GenWeightScalar(format!("{v} {unit}")))
            }
            _ => Err(InputValueError::expected_type(value)),
        }
    }
    fn to_value(&self) -> Value { Value::String(self.0.clone()) }
}
