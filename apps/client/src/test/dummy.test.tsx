import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { App } from '../App';

test('renders the initial app', () => {
  render(<App />);
  const element = screen.getByText(/Marketplace/i);
  expect(element).toBeInTheDocument();
});
