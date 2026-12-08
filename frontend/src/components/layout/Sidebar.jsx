import { NavLink } from 'react-router-dom';
import BlacweraLogo from '../BlacweraLogo';
import {
  LayoutDashboard,
  Package,
  Truck,
  ShoppingCart,
  FileText,
  RotateCcw,
  Wallet,
  BarChart3,
  Users,
  UserCheck,
  Settings,
  LogOut
} from 'lucide-react';

export default function Sidebar({ user, onLogout }) {
  const allLinks = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['ADMIN', 'MANAGER'] },
    { to: '/inventory', label: 'Inventory & Catalog', icon: Package, roles: ['ADMIN', 'MANAGER'] },
    { to: '/suppliers', label: 'Suppliers & GRN', icon: Truck, roles: ['ADMIN', 'MANAGER'] },
    { to: '/customers', label: 'Customers & Credit', icon: UserCheck, roles: ['ADMIN', 'MANAGER', 'CASHIER'] },
    { to: '/pos', label: 'POS Billing', icon: ShoppingCart, roles: ['ADMIN', 'MANAGER', 'CASHIER'] },
    { to: '/invoices', label: 'Sales Invoices', icon: FileText, roles: ['ADMIN', 'MANAGER', 'CASHIER'] },
    { to: '/returns', label: 'Returns & Refunds', icon: RotateCcw, roles: ['ADMIN', 'MANAGER', 'CASHIER'] },
    { to: '/expenses', label: 'Business Expenses', icon: Wallet, roles: ['ADMIN', 'MANAGER'] },
    { to: '/reports', label: 'Profit & Loss Reports', icon: BarChart3, roles: ['ADMIN', 'MANAGER'] },
    { to: '/staff', label: 'Staff & Permissions', icon: Users, roles: ['ADMIN'] }
  ];

  const allowedLinks = allLinks.filter((link) => link.roles.includes(user.role));

  return (
    <aside className="w-64 h-screen sticky top-0 bg-white border-r border-slate-200/80 flex flex-col shrink-0 print:hidden">
      {/* Fixed Top Brand Header */}
      <div className="px-6 py-5 border-b border-slate-100 shrink-0">
        <BlacweraLogo size={36} lightText={false} />
      </div>

      {/* Fixed User Profile Card */}
      <div className="px-5 py-4 text-center border-b border-slate-100 shrink-0">
        <div className="w-14 h-14 rounded-full mx-auto bg-blue-100 border-2 border-blue-600/20 overflow-hidden flex items-center justify-center shadow-xs">
          {user.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt={user.name}
              className="w-full h-full object-cover object-top"
            />
          ) : (
            <span className="text-lg font-extrabold text-blue-600">
              {user.name?.charAt(0).toUpperCase()}
            </span>
          )}
        </div>
        <h4 className="text-sm font-bold text-slate-900 mt-2.5 truncate">{user.name}</h4>
        <p className="text-[11px] text-slate-400 truncate mt-0.5">{user.email}</p>
        <span className="inline-block mt-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[10px] font-bold tracking-wide">
          {user.role} ACCESS
        </span>
      </div>

      {/* Independently Scrollable Navigation Menu */}
      <nav className="flex-1 overflow-y-auto px-4 py-3 space-y-1">
        {allowedLinks.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                  isActive
                    ? 'bg-blue-50 text-blue-600 font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* Fixed Bottom Settings & Sign Out */}
      <div className="p-4 border-t border-slate-100 space-y-1 shrink-0 bg-white">
        <NavLink
          to="/settings"
          className={({ isActive }) =>
            `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
              isActive
                ? 'bg-blue-50 text-blue-600 font-semibold'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`
          }
        >
          <Settings className="w-4 h-4 shrink-0" />
          <span>Profile & Settings</span>
        </NavLink>

        <button
          onClick={onLogout}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-red-50 hover:text-red-600 transition cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );
}
