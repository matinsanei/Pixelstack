use saleor_rustify_graphql::build_schema;

fn main() {
    let schema = build_schema(None);
    print!("{}", schema.sdl());
}