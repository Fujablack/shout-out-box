import "./globals.css";

export const metadata = {
  title: "Shout Out Box",
  description: "One global mic. Every shout lasts 20 seconds.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@400;700;800&display=swap"
        />
      </head>
      <body className="bg-sky font-sans text-white antialiased">{children}</body>
    </html>
  );
}
