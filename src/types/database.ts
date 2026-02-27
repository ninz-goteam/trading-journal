export interface Profile {
  id: string;
  initial_capital: number;
  current_capital: number;
  created_at: string;
  updated_at: string;
}

export interface Trade {
  id: string;
  user_id: string;
  symbol: string;
  side: "long" | "short";
  entry_price: number;
  exit_price: number | null;
  quantity: number;
  stop_loss: number | null;
  take_profit: number | null;
  status: "open" | "closed";
  pnl: number | null;
  pnl_percent: number | null;
  gross_pnl: number | null;
  fees: number;
  broker: string | null;
  notes: string | null;
  tags: string[];
  entry_date: string;
  exit_date: string | null;
  created_at: string;
}

export interface CapitalTransaction {
  id: string;
  user_id: string;
  type: "deposit" | "withdrawal";
  amount: number;
  note: string | null;
  created_at: string;
}

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: Omit<Profile, "created_at" | "updated_at">;
        Update: Partial<Omit<Profile, "id" | "created_at" | "updated_at">>;
      };
      trades: {
        Row: Trade;
        Insert: Omit<Trade, "id" | "created_at">;
        Update: Partial<Omit<Trade, "id" | "user_id" | "created_at">>;
      };
      capital_transactions: {
        Row: CapitalTransaction;
        Insert: Omit<CapitalTransaction, "id" | "created_at">;
        Update: never;
      };
    };
  };
}
