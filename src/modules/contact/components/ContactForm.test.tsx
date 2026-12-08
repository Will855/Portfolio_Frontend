import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ContactForm from './ContactForm';

// Mock GSAP to prevent animation issues in JSDOM
jest.mock('gsap', () => {
  const mockTimeline = {
    fromTo: jest.fn().mockReturnThis(),
    to: jest.fn().mockReturnThis(),
  };
  const mockGsap = {
    to: jest.fn(),
    fromTo: jest.fn(),
    timeline: jest.fn(() => mockTimeline),
  };
  return {
    __esModule: true,
    default: mockGsap,
    ...mockGsap,
  };
});

jest.mock('@gsap/react', () => ({
  useGSAP: (callback: () => void) => {
    callback();
  },
}));

// Mock Supabase
jest.mock('../../../shared/services/supabase/supabase', () => ({
  supabase: {
    from: jest.fn(() => ({
      insert: jest.fn().mockResolvedValue({ error: null }),
      select: jest.fn(() => ({
        eq: jest.fn(() => ({
          single: jest.fn().mockResolvedValue({ data: null, error: null }),
        })),
      })),
    })),
  },
  isSupabaseConfigured: true,
}));

// Mock IonIcon
jest.mock('@reacticons/ionicons', () => ({
  __esModule: true,
  default: (props: any) => <div data-testid="ion-icon" {...props} />
}));

// Mock Analytics
jest.mock('../../../core/utils/analytics', () => ({
  trackContactAttempt: jest.fn(),
}));

describe('ContactForm Monolith', () => {
  // El formulario lee `useSiteSettings`, que usa TanStack Query: sin un
  // `QueryClientProvider` el render falla con "No QueryClient set".
  const renderForm = () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    return render(
      <QueryClientProvider client={queryClient}>
        <ContactForm />
      </QueryClientProvider>
    );
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    delete (global as any).fetch;
  });

  it('renders all form fields', () => {
    renderForm();
    expect(screen.getByLabelText(/Nombre/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Teléfono/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Mensaje/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Enviar Mensaje/i })).toBeInTheDocument();
  });

  it('renders the honeypot field empty', () => {
    renderForm();
    expect(screen.getByLabelText(/No rellenes este campo/i)).toHaveValue('');
  });

  it('shows error when submitting empty fields', async () => {
    renderForm();
    const submitBtn = screen.getByRole('button', { name: /Enviar Mensaje/i });

    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText('Por favor, completa todos los campos del formulario.')).toBeInTheDocument();
    });
  });

  it('shows error for invalid email', async () => {
    const user = userEvent.setup();
    renderForm();

    await user.type(screen.getByLabelText(/Nombre/i), 'John Doe');
    await user.type(screen.getByLabelText(/Email/i), 'invalid-email');
    await user.type(screen.getByLabelText(/Mensaje/i), 'Hello world!');

    const form = screen.getByRole('button', { name: /Enviar Mensaje/i }).closest('form');
    fireEvent.submit(form!);

    await waitFor(() => {
      expect(screen.getByText('Por favor, ingresa un correo electrónico válido.')).toBeInTheDocument();
    });
  });

  it('submits successfully when fields are valid', async () => {
    const user = userEvent.setup();

    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true }),
    });
    (global as any).fetch = fetchMock;

    renderForm();

    await user.type(screen.getByLabelText(/Nombre/i), 'John Doe');
    await user.type(screen.getByLabelText(/Email/i), 'john@example.com');
    await user.type(screen.getByLabelText(/Mensaje/i), 'Hello world!');

    const submitBtn = screen.getByRole('button', { name: /Enviar Mensaje/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText('¡Formulario enviado con éxito!')).toBeInTheDocument();
    });

    // El formulario ya no escribe en Supabase desde el navegador: delega
    // en el endpoint `/api/contact`, que usa la clave de servicio.
    expect(fetchMock).toHaveBeenCalledWith('/api/contact', expect.objectContaining({ method: 'POST' }));

    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body).toMatchObject({
      name: 'John Doe',
      email: 'john@example.com',
      message: 'Hello world!',
      // El campo trampa viaja vacio cuando lo rellena una persona.
      website: '',
    });
  });
});
