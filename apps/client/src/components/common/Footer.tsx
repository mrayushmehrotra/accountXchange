export function Footer() {
  return (
    <footer className="border-t mt-auto">
      <div className="max-w-7xl mx-auto px-4 py-8 text-center text-sm text-muted-foreground">
        <p>&copy; {new Date().getFullYear()} AccountXchange. All rights reserved.</p>
        <p className="mt-1">Secure escrow marketplace for digital gaming accounts.</p>
      </div>
    </footer>
  );
}
