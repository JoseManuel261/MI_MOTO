export type MotorcycleModel = "V-Strom 160" | "DR160X";
export type ExpenseCategory =
  | "gasolina"
  | "aceite"
  | "revision_garantia"
  | "mantenimiento"
  | "repuestos"
  | "otros";

type Table<Row, Insert, Update> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export type Database = {
  public: {
    Tables: {
      motorcycles: Table<
        {
          id: string;
          user_id: string;
          model: MotorcycleModel | null;
          purchase_price: number | null;
          created_at: string;
        },
        {
          id?: string;
          user_id: string;
          model?: MotorcycleModel | null;
          purchase_price?: number | null;
          created_at?: string;
        },
        {
          model?: MotorcycleModel | null;
          purchase_price?: number | null;
        }
      >;
      credits: Table<
        {
          id: string;
          user_id: string;
          initial_amount: number;
          term_months: number;
          monthly_payment: number | null;
          current_balance: number | null;
          balance_updated_at: string | null;
          created_at: string;
        },
        {
          id?: string;
          user_id: string;
          initial_amount?: number;
          term_months?: number;
          monthly_payment?: number | null;
          current_balance?: number | null;
          balance_updated_at?: string | null;
          created_at?: string;
        },
        {
          initial_amount?: number;
          term_months?: number;
          monthly_payment?: number | null;
          current_balance?: number | null;
          balance_updated_at?: string | null;
        }
      >;
      credit_payments: Table<
        {
          id: string;
          user_id: string;
          credit_id: string;
          paid_on: string;
          amount: number;
          note: string | null;
          created_at: string;
        },
        {
          id?: string;
          user_id: string;
          credit_id: string;
          paid_on: string;
          amount: number;
          note?: string | null;
          created_at?: string;
        },
        {
          paid_on?: string;
          amount?: number;
          note?: string | null;
        }
      >;
      expenses: Table<
        {
          id: string;
          user_id: string;
          motorcycle_id: string | null;
          spent_on: string;
          category: ExpenseCategory;
          amount: number;
          odometer_km: number | null;
          note: string | null;
          created_at: string;
        },
        {
          id?: string;
          user_id: string;
          motorcycle_id?: string | null;
          spent_on: string;
          category: ExpenseCategory;
          amount: number;
          odometer_km?: number | null;
          note?: string | null;
          created_at?: string;
        },
        {
          motorcycle_id?: string | null;
          spent_on?: string;
          category?: ExpenseCategory;
          amount?: number;
          odometer_km?: number | null;
          note?: string | null;
        }
      >;
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
