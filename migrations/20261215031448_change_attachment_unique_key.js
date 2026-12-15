/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function(knex) {
  return knex.schema.alterTable("attachment", (table) => {
    table.dropUnique(["type"]);
    table.dropUnique(["path"]);
    table.dropUnique(["name"]);
    table.unique(["document_version_id", "name"]);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function(knex) {
  return knex.schema.alterTable("attachment", (table) => {
    table.dropUnique(["document_version_id", "name"]);
    table.unique(["name"]);
    table.unique(["path"]);
    table.unique(["type"]);
  });
};
