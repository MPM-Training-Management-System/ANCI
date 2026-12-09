
import {
  ApiClientOptions,
  ApiRequestOptions,
} from "./types";

export class ApiClient {
  constructor(
    private readonly options: ApiClientOptions
  ) {}

  private getErrorMessage(
    text: string,
    statusText: string
  ): string {
    if (!text) {
      return statusText || "Something went wrong.";
    }

    try {
      const error = JSON.parse(text);

      if (error.errors) {
        const validationErrors = Object.entries(
          error.errors
        )
          .flatMap(([field, messages]) => {
            if (Array.isArray(messages)) {
              return messages.map(
                (message) => String(message)
              );
            }

            return [String(messages)];
          })
          .filter(Boolean);

        if (validationErrors.length > 0) {
          return validationErrors.join("\n");
        }
      }

      return (
        error.message ||
        error.detail ||
        error.title ||
        error.error ||
        statusText ||
        "Something went wrong."
      );
    } catch {
      return text;
    }
  }

  async request<T>(
    endpoint: string,
    options: ApiRequestOptions = {}
  ): Promise<T> {
    const token = this.options.getToken
      ? await this.options.getToken()
      : null;

    const url = `${this.options.baseUrl}${endpoint}`;

    const method = options.method ?? "GET";

    console.log("================================");
    console.log("API REQUEST");
    console.log("URL:", url);
    console.log("METHOD:", method);
    console.log("HAS TOKEN:", !!token);
    console.log("================================");

    const headers = new Headers(options.headers);

    const isFormData =
      options.body instanceof FormData;

    if (!isFormData) {
      headers.set(
        "Content-Type",
        "application/json"
      );
    }

    if (token) {
      headers.set(
        "Authorization",
        `Bearer ${token}`
      );
    }

    let body: BodyInit | undefined;

    if (options.body === undefined) {
      body = undefined;
    } else if (isFormData) {
      const formData = options.body as FormData;

      console.log("================================");
      console.log("FORMDATA DEBUG");
      console.log("URL:", url);
      console.log("METHOD:", method);
      console.log(
        "HAS GoogleIdToken:",
        formData.has("GoogleIdToken")
      );

      const googleIdToken = formData.get("GoogleIdToken");

      console.log(
        "GoogleIdToken:",
        typeof googleIdToken === "string"
          ? `FOUND (${googleIdToken.length} chars)`
          : "MISSING"
      );

      console.log("FORMDATA FIELDS:");

      for (const [key, value] of formData.entries()) {
        if (key === "GoogleIdToken") {
          console.log(
            `${key}:`,
            typeof value === "string"
              ? `FOUND (${value.length} chars)`
              : "INVALID"
          );

          continue;
        }

        if (
          typeof File !== "undefined" &&
          value instanceof File
        ) {
          console.log(`${key}: FILE`, {
            name: value.name,
            type: value.type,
            size: value.size,
          });

          continue;
        }

        console.log(`${key}:`, value);
      }

      console.log("================================");

      body = formData;
    } else {
      body = JSON.stringify(options.body);
    }

    try {
      const response = await fetch(url, {
        ...options,
        headers,
        body,
      });

      console.log("STATUS:", response.status);
      console.log("STATUS TEXT:", response.statusText);

      const contentType = response.headers.get(
        "content-type"
      );

      console.log("CONTENT TYPE:", contentType);

      const text = await response.text();

      console.log("RESPONSE:", text);

      /*
       * ==========================================================
       * HANDLE ALL API ERRORS
       * ==========================================================
       */

      if (!response.ok) {
        const message = this.getErrorMessage(
          text,
          response.statusText
        );

        console.error("================================");
        console.error("API ERROR");
        console.error("STATUS:", response.status);
        console.error("URL:", url);
        console.error("ERROR MESSAGE:", message);
        console.error("RAW RESPONSE:", text);
        console.error("================================");

        /*
         * Do not treat login failures as expired sessions.
         *
         * Login can return 401 for:
         * - Invalid email or password
         * - Email not verified
         * - Pending approval
         * - Rejected account
         * - Inactive account
         */
        const isLoginRequest =
          endpoint.replace(/\/+$/, "").toLowerCase() ===
          "/api/auth/login";

        /*
         * Only trigger the global unauthorized handler
         * for other unauthorized requests.
         */
        if (
          response.status === 401 &&
          !isLoginRequest
        ) {
          console.error(
            "UNAUTHORIZED - SESSION EXPIRED"
          );

          this.options.onUnauthorized?.();

          if (
            typeof window !== "undefined" &&
            typeof CustomEvent !== "undefined"
          ) {
            window.dispatchEvent(
              new CustomEvent("auth:unauthorized")
            );
          }
        }

        throw new Error(message);
      }

      /*
       * ==========================================================
       * NO CONTENT
       * ==========================================================
       */

      if (
        response.status === 204 ||
        !text
      ) {
        return undefined as T;
      }

      /*
       * ==========================================================
       * JSON RESPONSE
       * ==========================================================
       */

      try {
        return JSON.parse(text) as T;
      } catch {
        return text as T;
      }
    } catch (error) {
      console.error("API REQUEST ERROR:", error);
      throw error;
    }
  }

  get<T>(url: string) {
    return this.request<T>(url, {
      method: "GET",
    });
  }

  post<T>(
    url: string,
    body?: unknown
  ) {
    return this.request<T>(url, {
      method: "POST",
      body,
    });
  }

  put<T>(
    url: string,
    body?: unknown
  ) {
    return this.request<T>(url, {
      method: "PUT",
      body,
    });
  }

  patch<T>(
    url: string,
    body?: unknown
  ) {
    return this.request<T>(url, {
      method: "PATCH",
      body,
    });
  }

  delete<T>(url: string) {
    return this.request<T>(url, {
      method: "DELETE",
    });
  }
}
