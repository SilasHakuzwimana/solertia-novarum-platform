import apiClient from "../api/client";

export interface Announcement {
  id: number;
  text: string;
  translations: Record<string, string>;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export const AnnouncementService = {
  // Get active announcement (public)
  async getActiveAnnouncement(): Promise<Announcement | null> {
    try {
      const response = await apiClient.fetchWithTimeout(
        "/api/announcements/active",
        {
          method: "GET",
        },
      );

      if (response.status === 200 && response.data?.success) {
        return response.data.data;
      }
      return null;
    } catch (error) {
      console.error("Failed to fetch announcement:", error);
      return null;
    }
  },

  // Get all announcements (admin only)
  async getAllAnnouncements(): Promise<Announcement[]> {
    try {
      const response = await apiClient.fetchWithTimeout("/api/announcements", {
        method: "GET",
      });

      if (response.status === 200 && response.data?.success) {
        return response.data.data;
      }
      return [];
    } catch (error) {
      console.error("Failed to fetch announcements:", error);
      return [];
    }
  },

  // Create or update announcement (admin only)
  async updateAnnouncement(
    text: string,
    translations: Record<string, string>,
  ): Promise<{ data?: Announcement; error?: string }> {
    try {
      const response = await apiClient.fetchWithTimeout("/api/announcements", {
        method: "POST",
        body: JSON.stringify({ text, translations }),
      });
      return response.status === 200 && response.data?.success
        ? { data: response.data.data }
        : { error: response.data?.error ?? response.error };
    } catch {
      return { error: "Network error. Please try again." };
    }
  },

  // Delete announcement (admin only)
  async deleteAnnouncement(): Promise<boolean> {
    try {
      const response = await apiClient.fetchWithTimeout("/api/announcements", {
        method: "DELETE",
      });

      return (response.status === 200 && response.data?.success) || false;
    } catch (error) {
      console.error("Failed to delete announcement:", error);
      return false;
    }
  },
};

export default AnnouncementService;
