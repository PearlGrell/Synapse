// Node has SQLite built in, but the installed @types/node is older than that.
declare module "node:sqlite" {
  type Value = string | number | null;
  interface Statement {
    get(...params: Value[]): Record<string, any> | undefined;
    run(...params: Value[]): { changes: number | bigint; lastInsertRowid: number | bigint };
  }
  export class DatabaseSync {
    constructor(path: string);
    exec(sql: string): void;
    prepare(sql: string): Statement;
  }
}
