import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import Button from './Button';

describe('Button', () => {
  it('should render children', () => {
    render(<Button>Click me</Button>);

    expect(screen.getByRole('button', { name: 'Click me' })).toBeTruthy();
  });

  it('should call onClick handler when clicked', () => {
    const handleClick = vi.fn(() => {});

    render(<Button onClick={handleClick}>Click me</Button>);

    fireEvent.click(screen.getByRole('button'));
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('should have type="button" by default', () => {
    render(<Button>Submit</Button>);

    expect(screen.getByRole('button').getAttribute('type')).toBe('button');
  });

  it('should be a filled button by default', () => {
    render(<Button>Solid</Button>);

    expect(screen.getByRole('button').classList).toContain('btn');
  });

  it('should be outlined as the neutral variant', () => {
    render(<Button variant="neutral">Neutral</Button>);

    expect(screen.getByRole('button').classList).toContain('btn-outline');
  });

  it('should keep a custom className', () => {
    render(<Button className="custom">Custom</Button>);

    expect(screen.getByRole('button').classList).toContain('custom');
  });

  it('should not call onClick when disabled', () => {
    const handleClick = vi.fn();

    render(
      <Button disabled onClick={handleClick}>
        Disabled
      </Button>
    );

    fireEvent.click(screen.getByRole('button'));
    expect(handleClick).not.toHaveBeenCalled();
  });
});
