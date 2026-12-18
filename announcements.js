(() => {
  const config = window.ANNOUNCEMENT_CONFIG;
  const supabaseApi = window.supabase;
  const announcementDialog = document.getElementById("announcementDialog");
  const announcementMessage = document.getElementById("announcementMessage");
  const announcementClose = document.getElementById("announcementClose");

  if (config?.supabaseUrl && config?.supabaseAnonKey && supabaseApi?.createClient) {
    const supabaseClient = supabaseApi.createClient(config.supabaseUrl, config.supabaseAnonKey);
    subscribeToAnnouncements(supabaseClient);
  } else {
    console.info("Live announcements are disabled until announcement-config.js has Supabase project settings.");
  }

  function showAnnouncement(message) {
    announcementMessage.textContent = message;
    if (!announcementDialog.open) announcementDialog.showModal();
  }

  function subscribeToAnnouncements(supabaseClient) {
    supabaseClient
      .channel("site-announcements")
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "announcements"
      }, ({ new: announcement }) => {
        if (!announcement || typeof announcement.message !== "string" || !announcement.message.trim()) {
          console.error("Received an announcement with no message.");
          return;
        }
        showAnnouncement(announcement.message);
      })
      .subscribe(status => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          console.error(`Announcement subscription failed: ${status}`);
        }
      });
  }

  announcementClose.addEventListener("click", () => {
    announcementDialog.close();
  });

  announcementDialog.addEventListener("cancel", event => event.preventDefault());
})();
