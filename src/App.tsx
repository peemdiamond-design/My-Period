import { useTheme } from './features/theme/ThemeProvider';

export default function App() {
  const { resolved, setMode } = useTheme();
  return (
    <main className="p-6">
      <h1 className="text-2xl font-bold">FanFlow</h1>
      <button className="mt-4 rounded-full bg-accent px-4 py-2 text-on-accent" onClick={() => setMode(resolved === 'dark' ? 'light' : 'dark')}>
        สลับโหมด
      </button>
    </main>
  );
}
