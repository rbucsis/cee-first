import './globals.css';
import { ThemeProvider } from '@/context/ThemeContext';

export const metadata = {
  title: 'CEE-First Director Portal',
  description: 'Early Childhood Education Management Platform',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="bg-app text-main w-screen h-screen overflow-hidden flex flex-col">
        <ThemeProvider>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}