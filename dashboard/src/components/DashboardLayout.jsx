import { Outlet } from "react-router-dom";
import { MarketProvider } from "../context/MarketContext";
import { TradeProvider } from "../context/TradeContext";
import TopBar from "./TopBar";
import WatchList from "./WatchList";
import OrderWindow from "./OrderWindow";
import Toasts from "./Toasts";

export default function DashboardLayout() {
  return (
    <MarketProvider>
      <TradeProvider>
        <div className="app-shell">
          <TopBar />
          <div className="app-body">
            <WatchList />
            <main className="content">
              <Outlet />
            </main>
          </div>
          <OrderWindow />
          <Toasts />
        </div>
      </TradeProvider>
    </MarketProvider>
  );
}
