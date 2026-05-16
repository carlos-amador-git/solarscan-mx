import { describe, expect, it } from "vitest";

import {
  API_BASE,
  PRIVACY_NOTICE_URL,
  PRIVACY_NOTICE_VERSION,
  REPO_URL,
  SWAGGER_DOCS_URL,
} from "./constants";

describe("constants", () => {
  it("API_BASE tiene un default sensato para dev", () => {
    expect(API_BASE).toMatch(/^https?:\/\/[\d.]+:8000$/);
  });

  it("SWAGGER_DOCS_URL se deriva de API_BASE si no hay env override", () => {
    expect(SWAGGER_DOCS_URL).toMatch(/\/docs$/);
    expect(SWAGGER_DOCS_URL).toContain(API_BASE);
  });

  it("PRIVACY_NOTICE_URL apunta al endpoint del backend", () => {
    expect(PRIVACY_NOTICE_URL).toMatch(/\/legal\/aviso-privacidad$/);
  });

  it("PRIVACY_NOTICE_VERSION es un string YYYY-MM-DD", () => {
    expect(PRIVACY_NOTICE_VERSION).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("REPO_URL es github.com público", () => {
    expect(REPO_URL).toBe("https://github.com/MarxCha/solarscan-mx");
  });
});
