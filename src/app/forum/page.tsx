export default function ForumPage() {
  return (
    <main
      style={{
        fontFamily: "system-ui",
        background: "#0f172a",
        color: "white",
        minHeight: "100vh",
        padding: "28px 16px 64px",
        textAlign: "center",
      }}
    >
      <p style={{ margin: "0 0 8px" }}>
        <a href="/" style={{ color: "#94a3b8", textDecoration: "none" }}>
          ← OzIntel
        </a>
      </p>
      <h1 style={{ color: "#5eead4", margin: "10px 0", fontSize: "2.4rem" }}>
        Forum
      </h1>
      <p style={{ color: "#cbd5e1", margin: "0 auto", maxWidth: 420, lineHeight: 1.45 }}>
        OzIntel forum.
      </p>
    </main>
  );
}
