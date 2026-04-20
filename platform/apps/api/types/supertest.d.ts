declare module "supertest" {
  import { Server } from "http";
  import { RequestHandler, Application } from "express";

  interface Response {
    status: number;
    body: any;
    headers: Record<string, string>;
    text: string;
  }

  interface Test extends Promise<Response> {
    expect(status: number): Test;
    expect(body: any): Test;
    send(body: any): Test;
    get(path: string): Test;
    post(path: string): Test;
    set(field: string, val: string): Test;
  }

  interface SuperTest {
    (app: Application | Server): {
      get(path: string): Test;
      post(path: string): Test;
      put(path: string): Test;
      delete(path: string): Test;
    };
  }

  const request: SuperTest;
  export default request;
}
