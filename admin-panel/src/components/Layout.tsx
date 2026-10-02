import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const Layout: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = [
    { label: 'Dashboard', path: '/dashboard' },
    { label: 'Users', path: '/users' },
    { label: 'Providers', path: '/providers' },
    { label: 'Bookings', path: '/bookings' },
    { label: 'Categories', path: '/categories' },
  ];

  return (
    <div className="flex h-screen bg-[#FFFCEF] text-[#1A1412] overflow-hidden font-sans">
      {/* Sidebar */}
      <aside className="w-64 bg-[#FFF8E7] border-r border-[#E8DFD3] flex flex-col justify-between shrink-0">
        <div>
          {/* Logo & Brand Header */}
          <div className="p-6 flex items-center space-x-3 border-b border-[#E8DFD3]">
            <div className="w-9 h-9 rounded-xl bg-[#7A1F3D] flex items-center justify-center font-bold text-white shadow-md shadow-[#7A1F3D]/20">
              T
            </div>
            <div>
              <h2 className="font-serif font-bold text-lg text-[#1A1412] leading-tight">
                Thozhilali
              </h2>
              <span className="text-[11px] uppercase tracking-wider text-[#6B5D56] font-medium">
                Admin Console
              </span>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="p-4 space-y-1.5">
            {navItems.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) =>
                  `flex items-center px-4 py-2.5 rounded-xl text-sm transition ${
                    isActive
                      ? 'bg-[#7A1F3D] text-white font-semibold shadow-sm shadow-[#7A1F3D]/20'
                      : 'text-[#6B5D56] font-medium hover:bg-[#FFFCEF] hover:text-[#1A1412]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Footer Logout Section */}
        <div className="p-4 border-t border-[#E8DFD3]">
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center px-4 py-2.5 rounded-xl text-sm font-medium text-[#6B5D56] hover:bg-[#FDE8E8] hover:text-[#9B2C2C] border border-transparent hover:border-[#F8B4B4] transition cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Layout Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Topbar Header */}
        <header className="h-16 bg-[#FFF8E7] border-b border-[#E8DFD3] px-6 flex items-center justify-between shrink-0">
          <div className="text-sm font-serif font-semibold text-[#6B5D56]">
            Thozhilali Management System
          </div>
          <div className="flex items-center space-x-3">
            <div className="text-right">
              <div className="text-xs font-semibold text-[#1A1412] truncate max-w-[180px]">
                {user?.user_id}
              </div>
              <span className="inline-block text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-md bg-[#F9EBEF] text-[#7A1F3D] border border-[#E8C4D0]">
                {user?.user_type}
              </span>
            </div>
          </div>
        </header>

        {/* Content Outlet */}
        <main className="flex-1 p-6 overflow-y-auto bg-[#FFFCEF]">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
