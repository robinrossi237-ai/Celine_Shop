import { Link, useLocation } from "wouter";
import { LayoutDashboard, ShoppingBag, ShoppingCart, Users, BarChart3, LogOut, Loader2, Moon, Sun, Package2, Menu } from "lucide-react";
import { useGetMe, useLogout } from "@workspace/api-client-react";
import { cn } from "@/lib/utils";
import { useState, useEffect } from "react";
import { AppIcon } from "@/components/ui/app-icon";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

const navigation = [
  { name: "Tableau de bord", href: "/", icon: LayoutDashboard },
  { name: "Nouvelle Vente", href: "/sales/new", icon: ShoppingCart },
  { name: "Produits", href: "/products", icon: ShoppingBag },
  { name: "Inventaire", href: "/inventory", icon: Package2 },
  { name: "Ventes", href: "/sales", icon: BarChart3 },
  { name: "Clients", href: "/customers", icon: Users },
  { name: "Rapports", href: "/reports", icon: BarChart3 },
];

function NavItems({
  location,
  onNavigate,
}: {
  location: string;
  onNavigate?: () => void;
}) {
  return (
    <>
      {navigation.map((item) => {
        const isActive = location === item.href || (item.href !== "/" && location.startsWith(item.href));
        return (
          <Link
            key={item.name}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "group flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all",
              isActive
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            )}
          >
            <AppIcon
              icon={item.icon}
              variant={isActive ? "soft" : "default"}
              className={cn(
                "p-1.5 transition-transform group-hover:scale-105",
                isActive && "bg-white/15 text-primary-foreground",
              )}
            />
            {item.name}
          </Link>
        );
      })}
    </>
  );
}

function AccountPanel({
  name,
  role,
  theme,
  toggleTheme,
  onLogout,
  logoutPending,
}: {
  name: string;
  role: string;
  theme: "light" | "dark";
  toggleTheme: () => void;
  onLogout: () => void;
  logoutPending: boolean;
}) {
  return (
    <div className="p-4 border-t border-sidebar-border">
      <div className="flex items-center gap-3 mb-4 px-2">
        <div className="w-8 h-8 rounded-full bg-primary/20 text-primary flex items-center justify-center font-serif text-lg font-bold">
          {name.charAt(0) || "U"}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium truncate">{name}</p>
          <p className="text-xs text-muted-foreground capitalize truncate">{role}</p>
        </div>
      </div>
      <div className="flex gap-2">
        <button
          onClick={toggleTheme}
          className="flex items-center justify-center rounded-md p-2 text-muted-foreground transition-colors hover:bg-muted"
          title="Changer le thème"
        >
          {theme === "light" ? <Moon className="w-4 h-4" strokeWidth={1.8} /> : <Sun className="w-4 h-4" strokeWidth={1.8} />}
        </button>
        <button
          onClick={onLogout}
          disabled={logoutPending}
          className="flex flex-1 items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-destructive transition-colors hover:bg-destructive/10"
        >
          <LogOut className="w-4 h-4" strokeWidth={1.8} />
          Déconnexion
        </button>
      </div>
    </div>
  );
}

export function Layout({ children }: { children: React.ReactNode }) {
  const [location, setLocation] = useLocation();
  const { data: user, isLoading, error } = useGetMe();
  const logoutMut = useLogout();
  const [theme, setTheme] = useState<"light" | "dark">(() => 
    localStorage.getItem("theme") === "dark" ? "dark" : "light"
  );
  const [menuOpen, setMenuOpen] = useState(false);

  // All hooks must be declared before any conditional returns
  useEffect(() => {
    if (theme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    localStorage.setItem("theme", theme);
  }, [theme]);

  useEffect(() => {
    if (!isLoading && (error || !user)) {
      setLocation("/login");
    }
  }, [isLoading, error, user, setLocation]);

  const toggleTheme = () => {
    setTheme(t => t === "light" ? "dark" : "light");
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !user) {
    return null;
  }

  const handleLogout = () => {
    logoutMut.mutate(undefined, {
      onSuccess: () => {
        localStorage.removeItem('celine_token');
        setLocation("/login");
      }
    });
  };

  return (
    <div className="min-h-screen flex bg-background text-foreground">
      {/* Sidebar */}
      <div className="w-64 border-r bg-sidebar flex flex-col hidden md:flex shrink-0">
        <div className="h-16 flex items-center px-6 border-b">
          <h1 className="font-serif text-2xl tracking-tight text-primary font-bold">Celine Shop</h1>
        </div>
        
        <div className="flex-1 overflow-y-auto py-6 flex flex-col gap-1 px-3">
          <NavItems location={location} />
        </div>

        <AccountPanel
          name={user.name || ""}
          role={user.role || ""}
          theme={theme}
          toggleTheme={toggleTheme}
          onLogout={handleLogout}
          logoutPending={logoutMut.isPending}
        />
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        {/* Mobile Header */}
        <div className="md:hidden h-14 border-b flex items-center gap-1 px-2 bg-sidebar">
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild>
              <button
                className="p-2 rounded-md text-muted-foreground transition-colors hover:bg-sidebar-accent"
                aria-label="Ouvrir le menu"
              >
                <Menu className="w-5 h-5" strokeWidth={1.8} />
              </button>
            </SheetTrigger>
            <SheetContent
              side="left"
              aria-describedby={undefined}
              className="w-64 max-w-[78vw] p-0 bg-sidebar border-r"
            >
              <div className="flex flex-col h-full">
                <div className="h-14 flex items-center border-b pl-4 pr-10">
                  <SheetTitle className="font-serif text-xl tracking-tight text-primary font-bold">
                    Celine Shop
                  </SheetTitle>
                </div>

                <div className="flex-1 overflow-y-auto py-4 flex flex-col gap-1 px-3">
                  <NavItems location={location} onNavigate={() => setMenuOpen(false)} />
                </div>

                <AccountPanel
                  name={user.name || ""}
                  role={user.role || ""}
                  theme={theme}
                  toggleTheme={toggleTheme}
                  onLogout={() => {
                    setMenuOpen(false);
                    handleLogout();
                  }}
                  logoutPending={logoutMut.isPending}
                />
              </div>
            </SheetContent>
          </Sheet>

          <h1 className="font-serif text-xl text-primary font-bold">Celine Shop</h1>
          <div className="flex-1" />
          <button 
            onClick={toggleTheme}
            className="p-2 text-muted-foreground"
            aria-label="Changer le thème"
          >
            {theme === "light" ? <Moon className="w-5 h-5" strokeWidth={1.8} /> : <Sun className="w-5 h-5" strokeWidth={1.8} />}
          </button>
        </div>
        
        <main className="flex-1 overflow-y-auto p-4 md:p-8">
          <div className="max-w-6xl mx-auto h-full">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
