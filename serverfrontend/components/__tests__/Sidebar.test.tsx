import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Sidebar } from '../Sidebar';

describe('Sidebar', () => {
  it('renders nav items and calls setActiveView on click', () => {
    const setActiveView = vi.fn();
    render(<Sidebar activeView="dashboard" setActiveView={setActiveView} />);

    const dashboard = screen.getByText(/Dashboard/i);
    expect(dashboard).toBeInTheDocument();

    const setup = screen.getByText(/Setup/i);
    expect(setup).toBeInTheDocument();

    fireEvent.click(setup);
    expect(setActiveView).toHaveBeenCalledWith('setup');
  });
});
