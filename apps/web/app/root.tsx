import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
} from "react-router";
import type { Route } from "./+types/root";
import "./app.css";

const THEME_INIT_SCRIPT = `
(function () {
  try {
    var saved = localStorage.getItem("treeloc-theme");
    var theme = saved === "light" || saved === "dark"
      ? saved
      : (window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
    document.documentElement.setAttribute("data-theme", theme);
  } catch (e) {
    document.documentElement.setAttribute("data-theme", "dark");
  }
})();
`;

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#0c1016" />
        <meta property="og:image" content="https://treeloc.s54a.in/og-image.jpg" />
        <meta property="og:image:type" content="image/jpeg" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:image" content="https://treeloc.s54a.in/og-image.jpg" />
        <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <Meta />
        <Links />
      </head>
      <body className="antialiased">
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  return <Outlet />;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let title = "Something went wrong";
  let detail = "An unexpected error occurred while rendering this page.";

  if (isRouteErrorResponse(error)) {
    title = error.status === 404 ? "404 — Page not found" : `${error.status} ${error.statusText}`;
    detail =
      error.status === 404
        ? "That path doesn't exist on treeloc.s54a.in."
        : String(error.data || detail);
  } else if (import.meta.env.DEV && error instanceof Error) {
    detail = error.message;
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col items-start justify-center px-6 py-24">
      <p className="font-mono text-sm" style={{ color: "var(--rust)" }}>
        treeloc
      </p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-3 text-base" style={{ color: "var(--text-muted)" }}>
        {detail}
      </p>
      <a
        href="/"
        className="mt-6 inline-flex items-center rounded-lg border px-4 py-2 font-mono text-sm transition"
        style={{
          borderColor: "var(--border-strong)",
          backgroundColor: "var(--surface)",
          color: "var(--cyan)",
        }}
      >
        ← Back to home
      </a>
    </main>
  );
}
