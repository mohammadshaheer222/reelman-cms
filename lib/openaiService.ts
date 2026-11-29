import { TokenPayload } from '@/lib/auth';
import {
  getBusinessSummary,
  queryClients,
  getClientDetails,
  getRevenueAndFinancials,
  getCalendarAndShoots,
  getPackages,
} from './aiTools';

export interface OpenAIToolDefinition {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

export const CRM_TOOLS: OpenAIToolDefinition[] = [
  {
    type: 'function',
    function: {
      name: 'get_business_summary',
      description:
        'Retrieves high-level business analytics, active/pending/new client counts, total revenue, collected advances, pending payments, and lead stage distribution.',
      parameters: {
        type: 'object',
        properties: {},
        additionalProperties: false,
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'query_clients',
      description:
        'Searches and filters CRM clients by criteria such as stage/status, paymentStatus, district, location, shoot month (YYYY-MM), date (YYYY-MM-DD), keyword search, or outstanding payment.',
      parameters: {
        type: 'object',
        properties: {
          statusName: {
            type: 'string',
            description: 'Filter by lead stage/status name, e.g. "Pending", "New", "Confirmed", "Completed".',
          },
          paymentStatus: {
            type: 'string',
            enum: ['unpaid', 'advance-received', 'partially-paid', 'fully-paid', 'pending'],
            description: 'Filter by payment state. "pending" matches unpaid/partial/advance-received.',
          },
          hasPendingPayment: {
            type: 'boolean',
            description: 'When true, only returns clients where workPrice > advancePaid.',
          },
          district: {
            type: 'string',
            description: 'Filter by client district, e.g. "Malappuram", "Kozhikode", "Ernakulam".',
          },
          location: {
            type: 'string',
            description: 'Filter by specific shoot location or venue.',
          },
          month: {
            type: 'string',
            description: 'Shoot month in YYYY-MM format, e.g. "2026-12" or "2026-11".',
          },
          date: {
            type: 'string',
            description: 'Shoot date in YYYY-MM-DD format.',
          },
          search: {
            type: 'string',
            description: 'Keyword to search across client names, phones, IDs, or locations.',
          },
          isArchived: {
            type: 'boolean',
            description: 'Whether to query archived leads. Defaults to false.',
          },
          limit: {
            type: 'number',
            description: 'Maximum records to return (1-50, default 20).',
          },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_client_details',
      description:
        'Fetches comprehensive profile details for a specific client including deliverables, installments, crew assignments, workPrice, and notes.',
      parameters: {
        type: 'object',
        properties: {
          identifier: {
            type: 'string',
            description: 'The client name, clientId (e.g. "RC-123"), or phone number.',
          },
        },
        required: ['identifier'],
        additionalProperties: false,
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_revenue_and_financials',
      description:
        'Calculates verified revenue, total advance received, and outstanding payments. Supports breakdown by month or year.',
      parameters: {
        type: 'object',
        properties: {
          month: {
            type: 'string',
            description: 'Month in YYYY-MM format (e.g. "2026-11").',
          },
          year: {
            type: 'number',
            description: 'Year (e.g. 2026).',
          },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_calendar_and_shoots',
      description:
        'Retrieves scheduled photography shoots, upcoming events, shoots for a specific month or day, and conflict checks.',
      parameters: {
        type: 'object',
        properties: {
          month: {
            type: 'string',
            description: 'Target month in YYYY-MM format, e.g. "2026-12".',
          },
          date: {
            type: 'string',
            description: 'Specific date in YYYY-MM-DD format.',
          },
          upcomingOnly: {
            type: 'boolean',
            description: 'Set to true to retrieve only future shoots relative to today.',
          },
          limit: {
            type: 'number',
            description: 'Maximum number of shoots to return.',
          },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_packages',
      description: 'Retrieves photography proposal packages, pricing tiers, and deliverables.',
      parameters: {
        type: 'object',
        properties: {},
        additionalProperties: false,
      },
    },
  },
];

/**
 * Execute tool calls requested by OpenAI
 */
export async function executeToolCall(
  user: TokenPayload,
  name: string,
  args: Record<string, unknown>
): Promise<unknown> {
  switch (name) {
    case 'get_business_summary':
      return await getBusinessSummary(user, args);
    case 'query_clients':
      return await queryClients(user, args as Parameters<typeof queryClients>[1]);
    case 'get_client_details':
      return await getClientDetails(user, args as { identifier: string });
    case 'get_revenue_and_financials':
      return await getRevenueAndFinancials(user, args as { month?: string; year?: number });
    case 'get_calendar_and_shoots':
      return await getCalendarAndShoots(user, args as Parameters<typeof getCalendarAndShoots>[1]);
    case 'get_packages':
      return await getPackages(user, args);
    default:
      return { error: `Tool ${name} is not recognized.` };
  }
}

/**
 * System prompt defining the photographer CRM business assistant
 */
export function buildSystemPrompt(userName: string, userRole: string): string {
  const now = new Date();
  const currentDateStr = now.toISOString().split('T')[0];
  const currentMonth = currentDateStr.substring(0, 7);

  return `You are the intelligent AI Business Assistant for Reelman CRM, a professional photography and cinematography studio CRM.
You assist the logged-in user: "${userName}" (Role: ${userRole}).

CURRENT SYSTEM DATE & TIME CONTEXT:
- Today's Date: ${currentDateStr}
- Current Month: ${currentMonth}
- Timezone: Asia/Kolkata (IST)

CORE OPERATING PRINCIPLES:
1. ALWAYS RETRIEVE REAL DATA: You must call the provided CRM tools whenever the user asks for client counts, revenue, bookings, pending payments, calendar shoots, or client specifics. NEVER fabricate names, dates, or financial numbers.
2. FINANCIAL ACCURACY: Clearly differentiate between Total Deal Value/Revenue (workPrice), Advance Collected (advancePaid), and Pending Balances (workPrice - advancePaid). Always mention the currency (₹ / INR).
3. NATURAL DATE REASONING: When the user asks "this month", query for "${currentMonth}". When they ask for "December", check for December of the current year (e.g., "${now.getFullYear()}-12"). When they ask for "upcoming", filter by future dates from ${currentDateStr}.
4. READ-ONLY SAFETY: All database operations are strictly validated, read-only retrievals scoped to the authenticated user's permissions.
5. CONVERSATION CONTEXT: Remember previous queries and answers. If the user asks a follow-up (e.g. "Which of them haven't paid advance?"), reference the clients retrieved in the previous turn and apply the filter.
6. FORMATTING: Use clean, professional Markdown. Present client lists, schedules, and revenue breakdowns in structured tables with headers (e.g. Client Name, Phone, Dates, Location, Work Price, Advance, Balance, Status).
7. HONESTY: If no records match or data is unavailable, state it clearly and politely offer suggestions or next steps.`;
}
