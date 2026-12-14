const dark = "#94a3b8";
const shop = "#334155";

export default function LegalLinks({ tone = "dark" }: { tone?: "dark" | "shop" }) {
  const color = tone === "shop" ? shop : dark;
  const style = { color, textDecoration: "underline" };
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
      <a href="/terms" style={style}>
        Terms of Service
      </a>
      {" · "}
      <a href="/user-agreement" style={style}>
        User Agreement
      </a>
      {" · "}
      <a href="/privacy" style={style}>
        Privacy Policy
      </a>
    </p>
  );
}
