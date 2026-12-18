import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { AegisProvider } from '../../../context/AegisContext';
import { DispatchConsolePage } from '../DispatchConsolePage';

describe('Member 5: DispatchConsolePage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('renders dispatch overview KPIs and filters active missions by stage', () => {
    render(
      <AegisProvider>
        <MemoryRouter>
          <DispatchConsolePage />
        </MemoryRouter>
      </AegisProvider>
    );

    expect(screen.getByText('Total Dispatches')).toBeInTheDocument();
    expect(screen.getByText('Active Dispatches')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Filter dispatches by stage'), {
      target: { value: 'En Route' },
    });
    expect(screen.getByText('UNIT-AMB-11')).toBeInTheDocument();
  });
});
