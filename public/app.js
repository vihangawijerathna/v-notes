const tokenKey = "token";

// API Configuration
// For local development: uses localhost
// For production: update the URL below with your deployed backend URL
const API_BASE =
  window.location.hostname === "localhost"
    ? "http://localhost:4000"
    : "https://v-notes-eight.vercel.app/"; // 👈 REPLACE THIS with your actual backend URL

const api = `${API_BASE}/api/notes`;

// Bootstrap token from URL hash or query (for /dashboard?token=...)
(function bootstrapAuth() {
  // 1. Check hash (legacy)
  let t = new URLSearchParams(location.hash.slice(1)).get("token");
  // 2. Check query param (for /dashboard?token=...)
  if (!t) t = new URLSearchParams(location.search).get("token");
  if (t) {
    localStorage.setItem(tokenKey, t);
    // Clean up URL: if on /dashboard, remove ?token=...
    if (location.pathname === "/dashboard") {
      history.replaceState({}, "", "/dashboard");
    } else {
      history.replaceState({}, "", location.pathname);
    }
  }
})();

const token = () => localStorage.getItem(tokenKey);
const authHeader = () =>
  token() ? { Authorization: `Bearer ${token()}` } : {};

// Parse JWT payload (base64url decode)
function parseJwt(token) {
  try {
    const base64Url = token.split(".")[1];
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split("")
        .map(function (c) {
          return "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2);
        })
        .join("")
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
}

function showUserBox() {
  const userBox = document.getElementById("userBox");
  const t = token();
  if (!t) return;
  const payload = parseJwt(t);
  if (!payload) return;
  // Try to get avatar from payload (if present)
  // If not, fallback to default icon
  let avatar = payload.avatar || "";
  if (!avatar) {
    // fallback: colored circle with first letter
    avatar = "";
  }
  // Remove login button if present
  const loginBtn = document.getElementById("googleLogin");
  if (loginBtn) loginBtn.style.display = "none";

  // Create avatar button
  let avatarBtn = document.getElementById("avatarBtn");
  if (!avatarBtn) {
    avatarBtn = document.createElement("button");
    avatarBtn.id = "avatarBtn";
    avatarBtn.className = "avatar-btn";
    avatarBtn.type = "button";
    avatarBtn.innerHTML = avatar
      ? `<img src="${avatar}" alt="avatar" class="avatar-img">`
      : `<span class="avatar-fallback">${(payload.name || "U")[0]}</span>`;
    userBox.appendChild(avatarBtn);
  }

  // Dropdown
  let dropdown = document.getElementById("userDropdown");
  if (!dropdown) {
    dropdown = document.createElement("div");
    dropdown.id = "userDropdown";
    dropdown.className = "user-dropdown";
    dropdown.style.display = "none";
    dropdown.innerHTML = `
      <div class="user-name">${payload.name || "User"}</div>
      <button id="logoutBtn" class="white">Log out</button>
    `;
    userBox.appendChild(dropdown);
  }

  avatarBtn.onclick = () => {
    dropdown.style.display =
      dropdown.style.display === "block" ? "none" : "block";
  };
  // Hide dropdown if click outside
  document.addEventListener("click", (e) => {
    if (!userBox.contains(e.target)) dropdown.style.display = "none";
  });
  // Logout
  document.getElementById("logoutBtn").onclick = () => {
    localStorage.removeItem(tokenKey);
    location.reload();
  };
}

const googleLoginBtn = document.getElementById("googleLogin");
if (token()) {
  showUserBox();
} else {
  googleLoginBtn.style.display = "";
  googleLoginBtn.addEventListener("click", () => {
    location.href = `${API_BASE}/auth/google`;
  });
}

// Enhanced list notes with loading states
async function listNotes() {
  const el = document.getElementById("notesEl");

  // Show loading state
  el.innerHTML = `
    <div style="grid-column: 1 / -1; text-align: center; padding: 60px 20px; color: var(--text-secondary);">
      <div style="font-size: 32px; margin-bottom: 16px;" class="loading">📝</div>
      <div style="font-size: 16px;">Loading your notes...</div>
    </div>
  `;

  try {
    const res = await fetch(api, { headers: authHeader() });
    if (res.status === 401) {
      el.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 60px 20px; color: var(--text-secondary);">
          <div style="font-size: 48px; margin-bottom: 16px;">🔒</div>
          <div style="font-size: 18px; font-weight: 600; margin-bottom: 8px;">Authentication Required</div>
          <div style="font-size: 14px;">Please sign in with Google to access your notes.</div>
        </div>
      `;
      return;
    }
    const notes = await res.json();
    render(notes);
  } catch (err) {
    console.error(err);
    el.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 60px 20px; color: var(--text-secondary);">
        <div style="font-size: 48px; margin-bottom: 16px;">⚠️</div>
        <div style="font-size: 18px; font-weight: 600; margin-bottom: 8px;">Connection Error</div>
        <div style="font-size: 14px; margin-bottom: 16px;">Unable to load your notes. Please try again.</div>
        <button onclick="listNotes()" class="white" style="padding: 12px 24px;">Retry</button>
      </div>
    `;
  }
}

// Google Keep-style composer functionality
const compactComposer = document.getElementById("compactComposer");
const expandedComposer = document.getElementById("expandedComposer");
const closeBtn = document.getElementById("closeBtn");

// Expand composer when clicking the compact version
compactComposer.addEventListener("click", () => {
  compactComposer.style.display = "none";
  expandedComposer.style.display = "block";
  // Focus on the content textarea
  document.getElementById("content").focus();
});

// Close expanded composer
function closeComposer() {
  expandedComposer.style.display = "none";
  compactComposer.style.display = "block";
  // Clear form
  document.getElementById("title").value = "";
  document.getElementById("content").value = "";
  document.getElementById("color").value = "#ffffff";
  document.getElementById("labels").value = "";

  // Reset edit mode
  delete expandedComposer.dataset.editingId;
  document.getElementById("addBtn").textContent = "Add Note";
}

closeBtn.addEventListener("click", closeComposer);

// Close composer when clicking outside
document.addEventListener("click", (e) => {
  if (
    expandedComposer.style.display !== "none" &&
    !expandedComposer.contains(e.target) &&
    !compactComposer.contains(e.target)
  ) {
    closeComposer();
  }
});

// Create note with better UX
document.getElementById("addBtn").addEventListener("click", async () => {
  const titleEl = document.getElementById("title");
  const contentEl = document.getElementById("content");
  const colorEl = document.getElementById("color");
  const labelsEl = document.getElementById("labels");

  // Validate required fields
  if (!titleEl.value.trim() || !contentEl.value.trim()) {
    // Add shake animation to empty fields
    [titleEl, contentEl].forEach((el) => {
      if (!el.value.trim()) {
        el.style.animation = "shake 0.5s ease-in-out";
        el.focus();
        setTimeout(() => (el.style.animation = ""), 500);
      }
    });
    return;
  }

  // Show loading state
  const addBtn = document.getElementById("addBtn");
  const originalText = addBtn.textContent;
  const isEditing = expandedComposer.dataset.editingId;

  addBtn.textContent = isEditing ? "Updating..." : "Adding...";
  addBtn.disabled = true;

  const payload = {
    title: titleEl.value.trim(),
    content: contentEl.value.trim(),
    color: colorEl.value,
    labels: labelsEl.value
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  };

  try {
    if (isEditing) {
      // Update existing note
      await fetch(`${api}/${isEditing}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...authHeader() },
        body: JSON.stringify(payload),
      });
    } else {
      // Create new note
      await fetch(api, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeader() },
        body: JSON.stringify(payload),
      });
    }

    // Clear form and close composer
    titleEl.value = "";
    contentEl.value = "";
    labelsEl.value = "";
    colorEl.value = "#ffffff";

    // Reset edit mode
    delete expandedComposer.dataset.editingId;
    addBtn.textContent = "Add Note";

    // Close the expanded composer
    closeComposer();

    // Show success animation
    addBtn.textContent = isEditing ? "Updated! ✓" : "Added! ✓";
    addBtn.style.background = "#10b981";

    setTimeout(() => {
      addBtn.textContent = "Add Note";
      addBtn.style.background = "";
      addBtn.disabled = false;
    }, 1500);

    listNotes();
  } catch (error) {
    console.error(error);
    addBtn.textContent = "Error ✗";
    addBtn.style.background = "#ef4444";
    setTimeout(() => {
      addBtn.textContent = isEditing ? "Update Note" : "Add Note";
      addBtn.style.background = "";
      addBtn.disabled = false;
    }, 2000);
  }
});

// Add CSS for shake animation
const style = document.createElement("style");
style.textContent = `
  @keyframes shake {
    0%, 100% { transform: translateX(0); }
    25% { transform: translateX(-5px); }
    75% { transform: translateX(5px); }
  }
`;
document.head.appendChild(style);

// Edit note functionality - opens composer with pre-filled data
window.editNote = async (id) => {
  try {
    // Fetch the note data
    const response = await fetch(`${api}/${id}`, {
      headers: authHeader(),
    });

    if (!response.ok) {
      throw new Error("Failed to fetch note");
    }

    const note = await response.json();

    // Pre-fill the composer with existing data
    document.getElementById("title").value = note.title;
    document.getElementById("content").value = note.content;
    document.getElementById("color").value = note.color || "#ffffff";
    document.getElementById("labels").value = note.labels
      ? note.labels.join(", ")
      : "";

    // Show the expanded composer
    compactComposer.style.display = "none";
    expandedComposer.style.display = "block";

    // Focus on the title field for editing
    document.getElementById("title").focus();

    // Store the note ID for updating instead of creating
    expandedComposer.dataset.editingId = id;

    // Change button text to "Update Note"
    document.getElementById("addBtn").textContent = "Update Note";
  } catch (error) {
    console.error("Edit failed:", error);
    alert("Failed to load note for editing");
  }
};

window.deleteNote = async (id) => {
  if (!confirm("Are you sure you want to delete this note?")) return;

  try {
    await fetch(`${api}/${id}`, {
      method: "DELETE",
      headers: authHeader(),
    });
    listNotes();
  } catch (error) {
    console.error("Delete failed:", error);
  }
};

// Enhanced render function with better note display
function render(notes) {
  const el = document.getElementById("notesEl");

  if (!notes || notes.length === 0) {
    el.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 60px 20px; color: var(--text-secondary);">
        <div style="font-size: 48px; margin-bottom: 16px;">📝</div>
        <div style="font-size: 18px; font-weight: 600; margin-bottom: 8px;">No notes yet</div>
        <div style="font-size: 14px;">Create your first note above to get started!</div>
      </div>
    `;
    return;
  }

  el.innerHTML = notes
    .map((n) => {
      const labels =
        n.labels && n.labels.length > 0
          ? `<div class="labels">
             ${n.labels
               .map((label) => `<span class="label-tag">${label}</span>`)
               .join("")}
           </div>`
          : "";

      const createdDate = new Date(n.createdAt);
      const timeString = createdDate.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      });
      const dateString = createdDate.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year:
          new Date().getFullYear() !== createdDate.getFullYear()
            ? "numeric"
            : undefined,
      });
      const formattedDateTime = `${timeString}, ${dateString}`;

      return `
        <div class="note" style="background:${n.color};">
          <h4>${n.title}</h4>
          <p>${n.content}</p>
          ${labels}
          <div class="actions">
            <button onclick="editNote('${n._id}')" class="edit-btn">Edit</button>
            <button onclick="deleteNote('${n._id}')" class="delete-btn">Delete</button>
            <span style="font-size: 11px; color: var(--muted); margin-left: auto;">${formattedDateTime}</span>
          </div>
        </div>
      `;
    })
    .join("");
}

listNotes();
