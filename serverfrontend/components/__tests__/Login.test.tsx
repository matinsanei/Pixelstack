import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AuthProvider } from '../AuthContext';
import { LoginPage } from '../LoginPage';

describe('LoginPage', () => {
  it('shows validation and allows successful login with mock creds', async () => {
    const onSuccess = vi.fn();
    render(
      <AuthProvider>
        <LoginPage onSuccess={onSuccess} />
      </AuthProvider>
    );

    fireEvent.click(screen.getByText(/Sign in/i));
    expect(await screen.findByText(/Username and password are required./i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Username/i), { target: { value: 'admin' } });
    fireEvent.change(screen.getByLabelText(/Password/i), { target: { value: 'ignite123' } });
    fireEvent.click(screen.getByText(/Sign in/i));

    await waitFor(() => expect(onSuccess).toHaveBeenCalled());
  });

  it('locks out after multiple failed attempts', async () => {
    render(
      <AuthProvider>
        <LoginPage />
      </AuthProvider>
    );

    for (let i = 0; i < 5; i++) {
      fireEvent.change(screen.getByLabelText(/Username/i), { target: { value: 'bad' } });
      fireEvent.change(screen.getByLabelText(/Password/i), { target: { value: 'bad' } });
      fireEvent.click(screen.getByText(/Sign in/i));
    }

    expect(await screen.findByText(/Locked for 1 minute/i)).toBeInTheDocument();
  });
});
