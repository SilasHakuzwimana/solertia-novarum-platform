import apiClient from "./client";

export class AdminService {
  static async getStats(): Promise<any> {
    try {
      const response = await apiClient.fetchWithTimeout("/api/stats/admin");
      return response;
    } catch (error) {
      return { status: 500, error: "Failed to fetch stats" };
    }
  }

  static async getPartnerships(): Promise<any> {
    try {
      const response = await apiClient.fetchWithTimeout(
        "/api/partnerships/admin/all"
      );
      return response;
    } catch (error) {
      return { status: 500, error: "Failed to fetch partnerships" };
    }
  }

  static async getApplications(): Promise<any> {
    try {
      const response = await apiClient.fetchWithTimeout(
        "/api/applications/admin/all"
      );
      return response;
    } catch (error) {
      return { status: 500, error: "Failed to fetch applications" };
    }
  }

  static getLeads(): Promise<any> {
    return apiClient.fetchWithTimeout("/api/leads/admin/all");
  }

  /** Emails sent from the inbox. */
  static getReplies(): Promise<any> {
    return apiClient.fetchWithTimeout("/api/inbox/replies");
  }

  static sendReply(reply: object): Promise<any> {
    return apiClient.fetchWithTimeout("/api/inbox/replies", {
      method: "POST",
      body: JSON.stringify(reply),
    });
  }

  /** Prices, job openings, social links or client stories, as one document. */
  static getSite(path: "prices" | "admin/jobs" | "social" | "admin/stories" | "admin/payment"): Promise<any> {
    return apiClient.fetchWithTimeout(`/api/site/${path}`);
  }

  /** Every product, with downloads counted per file. */
  static getProducts(): Promise<any> {
    return apiClient.fetchWithTimeout("/api/site/admin/products");
  }

  static createProduct(value: unknown): Promise<any> {
    return apiClient.fetchWithTimeout("/api/site/admin/products", { method: "POST", body: JSON.stringify({ value }) });
  }

  /** Refused with 409 when someone saved the product after `version` was read. */
  static updateProduct(slug: string, value: unknown, version: number): Promise<any> {
    return apiClient.fetchWithTimeout(`/api/site/admin/products/${encodeURIComponent(slug)}`, {
      method: "PUT",
      body: JSON.stringify({ value, version }),
    });
  }

  static deleteProduct(slug: string): Promise<any> {
    return apiClient.fetchWithTimeout(`/api/site/admin/products/${encodeURIComponent(slug)}`, { method: "DELETE" });
  }

  static reorderProducts(slugs: string[]): Promise<any> {
    return apiClient.fetchWithTimeout("/api/site/admin/products-order", { method: "PUT", body: JSON.stringify({ slugs }) });
  }

  static saveSite(key: "prices" | "jobs" | "social" | "stories" | "payment", value: unknown): Promise<any> {
    return apiClient.fetchWithTimeout(`/api/site/${key}`, {
      method: "POST",
      body: JSON.stringify({ value }),
    });
  }

  /**
   * Shrinks a picture in the browser to at most `longest` pixels on its longer side, then stores it.
   * Phones take photos of several megabytes; visitors on weak connections should not download them.
   */
  static async uploadImage(
    file: File,
    longest = 1600,
  ): Promise<{ src: string; width: number; height: number } | { error: string }> {
    const bitmap = await createImageBitmap(file).catch(() => null);
    if (!bitmap) return { error: "This file is not a picture the browser can read. Try a JPEG, PNG or WebP." };
    const scale = Math.min(1, longest / Math.max(bitmap.width, bitmap.height));
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    // Browsers that cannot write WebP give a PNG instead
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/webp", 0.85));
    if (!blob) return { error: "The picture could not be prepared. Try another file." };
    try {
      const res = await fetch("/api/site/images", {
        method: "POST",
        headers: { "Content-Type": blob.type, Accept: "application/json" },
        body: blob,
      });
      const body = await res.json().catch(() => ({}));
      return res.ok ? { src: body.data.src, width, height } : { error: body.error ?? "Not uploaded. Try again." };
    } catch {
      return { error: "No connection. Try again." };
    }
  }

  /** Orders, newest first; `status` and `q` (reference, name, email or phone) narrow the list. */
  static getOrders(params: { status?: string; q?: string; offset?: number }): Promise<any> {
    const query = new URLSearchParams();
    if (params.status) query.set("status", params.status);
    if (params.q) query.set("q", params.q);
    if (params.offset) query.set("offset", String(params.offset));
    return apiClient.fetchWithTimeout(`/api/orders/admin?${query}`);
  }

  /** Issues the licence keys and emails them. The answer carries the keys: they cannot be read again. */
  static markPaid(id: number, paymentReference: string): Promise<any> {
    return apiClient.fetchWithTimeout(`/api/orders/admin/${id}/paid`, {
      method: "POST",
      body: JSON.stringify({ paymentReference }),
    });
  }

  /** Asks pawaPay about the order's mobile money payment; issues the keys if it arrived. */
  static checkPayment(id: number): Promise<any> {
    return apiClient.fetchWithTimeout(`/api/orders/admin/${id}/check`, { method: "POST" });
  }

  static cancelOrder(id: number): Promise<any> {
    return apiClient.fetchWithTimeout(`/api/orders/admin/${id}/cancel`, { method: "POST" });
  }

  static getLicences(q: string): Promise<any> {
    return apiClient.fetchWithTimeout(`/api/licences/admin?${new URLSearchParams(q ? { q } : {})}`);
  }

  static changeLicence(id: number, action: "revoke" | "restore" | "extend" | "reset"): Promise<any> {
    return apiClient.fetchWithTimeout(`/api/licences/admin/${id}/${action}`, { method: "POST" });
  }

  /** A new key for the same licence, emailed to the customer; the old key stops working. */
  static replaceKey(id: number): Promise<any> {
    return apiClient.fetchWithTimeout(`/api/licences/admin/${id}/replace`, { method: "POST" });
  }

  static removeDevice(id: number, device: string): Promise<any> {
    return apiClient.fetchWithTimeout(`/api/licences/admin/${id}/devices/${encodeURIComponent(device)}`, {
      method: "DELETE",
    });
  }

  static updateRecord(
    resource: string,
    id: number,
    data: { status: string; notes: string },
  ): Promise<any> {
    return apiClient.fetchWithTimeout(`/api/${resource}/admin/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  }

  static deleteRecord(resource: string, id: number): Promise<any> {
    return apiClient.fetchWithTimeout(`/api/${resource}/admin/${id}`, {
      method: "DELETE",
    });
  }
}
