import {Bell, ChevronDown, Cloud, Copy, LogOut, RefreshCw, Settings} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {Link, NavLink} from 'react-router-dom';
import {cn, shortenAddress} from '@/lib/utils';
import {useWallet} from '@/lib/wallet/useWallet';
import {primaryNavItems, secondaryNavItems} from './navigation';

export function TopNav() {
  const {address, chainName, nativeBalance, isConnected, isConnecting, isDisconnecting, isWalletAvailable, error, connect, disconnect, refresh} =
    useWallet();

  const [menuOpen, setMenuOpen] = useState(false);
  const [copyHint, setCopyHint] = useState<string>();
  const menuRef = useRef<HTMLDivElement | null>(null);

  const walletLabel = isConnecting
    ? 'Connecting...'
    : isDisconnecting
      ? 'Disconnecting...'
      : isConnected && address
        ? shortenAddress(address)
        : isWalletAvailable
          ? 'Connect Wallet'
          : 'Install Wallet';

  const walletTitle = error ?? address ?? walletLabel;

  useEffect(() => {
    if (!menuOpen) {
      return;
    }

    const closeOnOutside = (event: MouseEvent) => {
      if (!menuRef.current) {
        return;
      }

      if (!menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };

    const closeOnEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };

    window.addEventListener('mousedown', closeOnOutside);
    window.addEventListener('keydown', closeOnEsc);
    return () => {
      window.removeEventListener('mousedown', closeOnOutside);
      window.removeEventListener('keydown', closeOnEsc);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!isConnected) {
      setMenuOpen(false);
    }
  }, [isConnected]);

  const handleWalletButtonClick = async () => {
    if (isConnecting || isDisconnecting) {
      return;
    }

    if (!isConnected) {
      try {
        await connect();
      } catch {
        // Errors are surfaced by wallet state message.
      }
      return;
    }

    setMenuOpen((current) => !current);
  };

  const copyAddress = async () => {
    if (!address) {
      return;
    }

    try {
      await navigator.clipboard.writeText(address);
      setCopyHint('Address copied');
      setTimeout(() => setCopyHint(undefined), 1800);
    } catch {
      setCopyHint('Copy failed');
      setTimeout(() => setCopyHint(undefined), 1800);
    }
  };

  const disconnectWallet = async () => {
    try {
      await disconnect();
    } catch {
      // Errors are surfaced by wallet state message.
    }
    setMenuOpen(false);
  };

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-4 pt-4 md:px-6">
      <nav className="glass-panel mx-auto flex max-w-[96rem] items-center gap-4 rounded-full px-4 py-3 md:px-6">
        <div className="flex min-w-0 flex-1 items-center gap-4 md:gap-8">
          <Link to="/dashboard" className="flex shrink-0 items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary text-on-primary shadow-sm">
              <Cloud size={20} fill="currentColor" />
            </div>
            <p className="text-base font-extrabold tracking-tight text-slate-900 md:text-lg">Aurora Treasury</p>
          </Link>
          <div className="hidden min-w-0 flex-1 items-center justify-center gap-1 overflow-hidden xl:flex">
            {primaryNavItems.map(({label, to}) => (
              <NavLink
                key={to}
                to={to}
                className={({isActive}) =>
                  cn(
                    'rounded-full px-3 py-2 text-[0.72rem] font-extrabold uppercase tracking-[0.14em] text-on-surface-variant transition-colors',
                    isActive && 'bg-white/60 text-primary',
                  )
                }
              >
                {label}
              </NavLink>
            ))}
            {secondaryNavItems.map(({label, to}) => (
              <NavLink
                key={to}
                to={to}
                className={({isActive}) =>
                  cn(
                    'hidden rounded-full px-3 py-2 text-[0.72rem] font-extrabold uppercase tracking-[0.14em] text-on-surface-variant transition-colors 2xl:inline-flex',
                    isActive && 'bg-white/60 text-primary',
                  )
                }
              >
                {label}
              </NavLink>
            ))}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 md:gap-3">
          <NavLink
            to="/notifications"
            className={({isActive}) =>
              cn(
                'hidden h-10 w-10 items-center justify-center rounded-full bg-white/40 text-on-surface-variant transition-colors hover:bg-white/60 md:flex',
                isActive && 'bg-white/70 text-primary',
              )
            }
            aria-label="Notifications"
          >
            <Bell size={18} />
          </NavLink>
          <NavLink
            to="/settings"
            className={({isActive}) =>
              cn(
                'hidden h-10 w-10 items-center justify-center rounded-full bg-white/40 text-on-surface-variant transition-colors hover:bg-white/60 md:flex',
                isActive && 'bg-white/70 text-primary',
              )
            }
            aria-label="Settings"
          >
            <Settings size={18} />
          </NavLink>

          <div className="relative" ref={menuRef}>
            <button
              className={cn(
                'aurora-button-primary flex max-w-[14rem] items-center gap-1 truncate whitespace-nowrap px-4 py-2 text-sm shadow-none md:px-5',
                isConnected && 'bg-white/80 text-primary hover:bg-white/90',
              )}
              title={walletTitle}
              onClick={handleWalletButtonClick}
              disabled={isConnecting || isDisconnecting}
            >
              <span className="truncate">{walletLabel}</span>
              {isConnected ? <ChevronDown size={14} /> : null}
            </button>

            {isConnected && menuOpen ? (
              <div className="absolute right-0 z-[60] mt-2 w-[18rem] rounded-2xl border border-white/60 bg-white/90 p-3 shadow-lg backdrop-blur-md">
                <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-on-surface-variant">Wallet</p>
                <p className="mt-2 text-sm font-bold text-slate-900">{shortenAddress(address)}</p>
                <p className="mt-1 text-xs font-medium text-on-surface-variant">{address}</p>

                <div className="mt-3 rounded-xl bg-white/70 p-3">
                  <p className="text-[0.7rem] font-extrabold uppercase tracking-[0.14em] text-on-surface-variant">Balance</p>
                  <p className="mt-1 text-lg font-extrabold text-slate-900">{nativeBalance ? `${nativeBalance} ETH` : '--'}</p>
                  <p className="mt-1 text-xs font-medium text-on-surface-variant">Network: {chainName ?? '--'}</p>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    className="flex items-center justify-center gap-1 rounded-xl bg-white px-3 py-2 text-xs font-bold text-slate-900 transition-colors hover:bg-slate-100"
                    onClick={copyAddress}
                  >
                    <Copy size={14} />
                    Copy
                  </button>
                  <button
                    type="button"
                    className="flex items-center justify-center gap-1 rounded-xl bg-white px-3 py-2 text-xs font-bold text-slate-900 transition-colors hover:bg-slate-100"
                    onClick={() => void refresh()}
                  >
                    <RefreshCw size={14} />
                    Refresh
                  </button>
                </div>

                <button
                  type="button"
                  className="mt-3 flex w-full items-center justify-center gap-1 rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 transition-colors hover:bg-rose-100"
                  onClick={() => void disconnectWallet()}
                >
                  <LogOut size={14} />
                  Disconnect
                </button>

                {copyHint ? <p className="mt-2 text-center text-xs font-semibold text-on-surface-variant">{copyHint}</p> : null}
              </div>
            ) : null}
          </div>
        </div>
      </nav>

      {!isWalletAvailable ? (
        <p className="mx-auto mt-2 max-w-[96rem] px-3 text-right text-xs font-semibold text-on-surface-variant md:px-6">
          No injected EVM wallet detected in this browser.
        </p>
      ) : error ? (
        <p className="mx-auto mt-2 max-w-[96rem] px-3 text-right text-xs font-semibold text-error md:px-6">{error}</p>
      ) : null}
    </header>
  );
}
