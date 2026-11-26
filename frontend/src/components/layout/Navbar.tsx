import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Menu, X, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from '@/context/AuthContext';

const Navbar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { user, logoutUser } = useAuth();
  const userRole = user?.role;

  useEffect(() => {
    setIsOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, [location.pathname]);

  const navLinks = [
    { name: 'Home', path: '/' },
    { name: 'About', path: '/about' },
    { name: 'Programs', path: '/programs' },
    { name: 'Gallery', path: '/gallery' },
    { name: 'Tournaments', path: '/tournaments' },
    { name: 'Contact', path: '/contact' },
  ];

  const handleJoinClick = () => {
    navigate('/programs');
  };

  const handleLoginClick = () => {
    navigate('/login');
  };

  const handleDashboardClick = () => {
    if (userRole === 'coach') {
      navigate('/coach-dashboard');
    } else if (userRole === 'parent') {
      navigate('/parent-dashboard');
    }
  };

  const handleLogout = async () => {
    await logoutUser();
    toast({
      title: "Logged out successfully",
      description: "You have been logged out of your account.",
    });
    navigate('/', { replace: true });
  };

  return (
    <header
      className={`fixed w-full top-0 z-50 transition-all duration-300 ${scrolled || isOpen ? 'bg-black/95 backdrop-blur-md py-3' : 'bg-transparent py-4 sm:py-5'
        }`}
    >
      <div className="container mx-auto flex items-center justify-between px-4">
        {/* Logo */}
        <Link to="/" className="flex items-center flex-shrink-0">
          <img
            src="/images/Logo.png"
            alt="BaseLine Academy"
            className="h-11 sm:h-12 md:h-14 lg:h-16"
          />
        </Link>

        {/* Desktop Navigation */}
        <nav className="hidden lg:flex items-center space-x-6 xl:space-x-8">
          {navLinks.map((link) => (
            <Link
              key={link.name}
              to={link.path}
              className={`${location.pathname === link.path ? 'text-baseline-yellow' : 'text-white'} hover:text-baseline-yellow font-medium transition-colors duration-300 whitespace-nowrap`}
            >
              {link.name}
            </Link>
          ))}
          <div className="flex items-center space-x-3 xl:space-x-4">
            {userRole ? (
              <div className="flex items-center space-x-3 xl:space-x-4">
                <Button className="button-outline" onClick={handleDashboardClick}>
                  Dashboard
                </Button>
                <Button variant="ghost" onClick={handleLogout} className="text-gray-300">
                  <LogOut size={18} className="mr-2" /> Logout
                </Button>
              </div>
            ) : (
              <Button className="button-outline" onClick={handleLoginClick}>
                Login
              </Button>
            )}
            <Button className="button-primary" onClick={handleJoinClick}>
              Join Now
            </Button>
          </div>
        </nav>

        {/* Mobile Menu Button */}
        <button
          type="button"
          aria-label={isOpen ? "Close navigation menu" : "Open navigation menu"}
          onClick={() => setIsOpen(!isOpen)}
          className="lg:hidden text-white hover:text-baseline-yellow p-2 -mr-2 min-w-[44px] min-h-[44px] flex items-center justify-center"
        >
          {isOpen ? <X size={28} /> : <Menu size={28} />}
        </button>
      </div>

      {/* Mobile & Tablet Navigation */}
      {isOpen && (
        <div className="fixed inset-0 top-[68px] sm:top-[72px] md:top-[80px] bg-black/95 backdrop-blur-sm z-50 flex flex-col lg:hidden animate-fade-in h-[calc(100dvh-68px)] sm:h-[calc(100dvh-72px)] md:h-[calc(100dvh-80px)] overflow-y-auto">
          <div className="container mx-auto py-6 sm:py-8 px-4 flex flex-col space-y-4 sm:space-y-6">
            {navLinks.map((link, index) => (
              <Link
                key={link.name}
                to={link.path}
                onClick={() => setIsOpen(false)}
                className={`${location.pathname === link.path ? 'text-baseline-yellow' : 'text-white'} hover:text-baseline-yellow text-xl sm:text-2xl font-semibold py-1.5 transition-all duration-300 ${isOpen ? 'animate-slide-in' : ''
                  }`}
                style={{ animationDelay: `${index * 0.1}s` }}
              >
                {link.name}
              </Link>
            ))}
            <div className="flex flex-col space-y-3 sm:space-y-4 mt-6 pb-10">
              {userRole ? (
                <>
                  <Button
                    className="button-outline w-full min-h-[44px]"
                    onClick={() => {
                      setIsOpen(false);
                      handleDashboardClick();
                    }}
                  >
                    Dashboard
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setIsOpen(false);
                      handleLogout();
                    }}
                    className="w-full text-gray-300 min-h-[44px]"
                  >
                    <LogOut size={18} className="mr-2" /> Logout
                  </Button>
                </>
              ) : (
                <Link to="/login" onClick={() => setIsOpen(false)} className="block w-full">
                  <Button className="button-outline w-full min-h-[44px]">Login</Button>
                </Link>
              )}
              <Button
                className="button-primary w-full min-h-[44px]"
                onClick={() => {
                  setIsOpen(false);
                  handleJoinClick();
                }}
              >
                Join Now
              </Button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};

export default Navbar;
