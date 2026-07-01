import type { Metadata } from "next"
import { GeistSans } from "geist/font/sans"
import { GeistMono } from "geist/font/mono"
import { Providers } from "./providers"
import "./globals.css"

export const metadata: Metadata = {
  title: {
    default: "R. L. LOGISTICS — Transport Billing System",
    template: "%s | R. L. LOGISTICS"
  },
  description: "Simple, reliable Transport Bill generator and database ledger for R. L. LOGISTICS.",
  metadataBase: new URL("http://localhost:3000"),
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${GeistSans.variable} ${GeistMono.variable} antialiased`}
    >
      <body className="bg-background text-foreground font-sans grain">
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
