export default function LegalLinks() {
  const style = { color: "#94a3b8", textDecoration: "underline" };
  return (
    <p
      style={{
        textAlign: "center",
        fontSize: "0.9rem",
        lineHeight: 1.5,
        margin: "12px auto",
        maxWidth: 460,
      }}
    >
      <a href="/operations/legal/terms" style={style}>
        Terms of Service
      </a>
      {" · "}
      <a href="/operations/legal/user-agreement" style={style}>
        User Agreement
      </a>
      {" · "}
      <a href="/operations/legal/privacy" style={style}>
        Privacy Policy
      </a>
    </p>
  );
}
