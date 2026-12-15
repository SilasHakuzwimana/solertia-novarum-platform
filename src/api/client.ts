export interface APIResponse<T = any> {
  data?: T;
  error?: string;
  status: number;
  success: boolean;
}

class APIClient {
  private timeout = 30000;
  private headers = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };

  public async fetchWithTimeout<T = any>(
    url: string,
    options: RequestInit = {},
  ): Promise<APIResponse<T>> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeout);

    try {
      const response = await fetch(url, {
        ...options,
        headers: {
          ...this.headers,
          ...options.headers,
        },
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      const data = await response.json();

      return {
        data: data,
        status: response.status,
        success: response.ok,
        ...(response.ok ? {} : { error: data.error || "Request failed" }),
      };
    } catch (error: any) {
      clearTimeout(timeoutId);

      if (error.name === "AbortError") {
        return {
          status: 408,
          error: "Request timeout - server took too long to respond",
          success: false,
        };
      }

      return {
        status: 500,
        error: error.message || "Network error occurred",
        success: false,
      };
    }
  }
}

export const apiClient = new APIClient();
export default apiClient;
