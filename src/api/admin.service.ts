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

  /** Prices, job openings or social links, as one document. */
  static getSite(path: "prices" | "admin/jobs" | "social"): Promise<any> {
    return apiClient.fetchWithTimeout(`/api/site/${path}`);
  }

  static saveSite(key: "prices" | "jobs" | "social", value: unknown): Promise<any> {
    return apiClient.fetchWithTimeout(`/api/site/${key}`, {
      method: "POST",
      body: JSON.stringify({ value }),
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
