import { useState } from "react";
import { useLocation } from "wouter";
import { useLogin } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2 } from "lucide-react";

export default function Login() {
  const [, setLocation] = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const loginMut = useLogin();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    
    loginMut.mutate({ data: { email, password } }, {
      onSuccess: (data) => {
        localStorage.setItem("celine_token", data.token);
        setLocation("/");
      },
      onError: () => {
        setError("Identifiants incorrects. Veuillez réessayer.");
      }
    });
  };

  return (
    <div className="min-h-screen w-full flex bg-background relative overflow-hidden">
      {/* Decorative background elements */}
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-primary/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-accent/20 rounded-full blur-3xl pointer-events-none" />
      
      <div className="flex-1 flex flex-col items-center justify-center p-6 relative z-10 animate-in fade-in duration-500">
        <div className="w-full max-w-md space-y-8">
          <div className="text-center space-y-2">
            <h1 className="font-serif text-4xl tracking-tight text-primary font-bold">
              CELINE SHOP
            </h1>
            <p className="text-muted-foreground text-sm uppercase tracking-widest">
              Gestion de Boutique
            </p>
          </div>

          <div className="bg-card border border-border rounded-xl p-8 shadow-xl">
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-foreground">Email</label>
                  <Input 
                    type="email" 
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder="contact@celineshop.com"
                    className="h-11"
                  />
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-medium text-foreground">Mot de passe</label>
                  </div>
                  <Input 
                    type="password" 
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    placeholder="••••••••"
                    className="h-11"
                  />
                </div>
              </div>

              {error && (
                <div className="p-3 rounded bg-destructive/10 text-destructive text-sm text-center">
                  {error}
                </div>
              )}

              <Button 
                type="submit" 
                className="w-full h-11 text-base font-medium"
                disabled={loginMut.isPending}
              >
                {loginMut.isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : "Se connecter"}
              </Button>
            </form>
          </div>
          
          <p className="text-center text-xs text-muted-foreground">
            Accès réservé au personnel de la boutique.
          </p>
        </div>
      </div>
      
      {/* Right side image panel for visual impact */}
      <div className="hidden lg:block lg:w-1/2 bg-muted relative">
        <div className="absolute inset-0 bg-gradient-to-tr from-primary/80 to-transparent mix-blend-multiply" />
        <img 
          src="https://images.unsplash.com/photo-1445205170230-053b83016050?q=80&w=2071&auto=format&fit=crop" 
          alt="Fashion Boutique" 
          className="w-full h-full object-cover grayscale-[20%]"
        />
      </div>
    </div>
  );
}
