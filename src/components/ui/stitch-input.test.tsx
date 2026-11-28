import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { expect, it } from 'vitest';
import { StitchInput } from './stitch-input';
function Field({ initial = '0' }) { const [value, setValue] = useState(initial); return <StitchInput aria-label="Стежки" value={value} onValueChange={setValue} />; }
it('selects zero on focus and allows replacement, clearing, blur normalization and paste-style changes', () => {
 render(<Field />); const input = screen.getByLabelText('Стежки') as HTMLInputElement;
 fireEvent.focus(input); expect(input.selectionStart).toBe(0); expect(input.selectionEnd).toBe(1);
 fireEvent.change(input, { target: { value: '7' } }); expect(input).toHaveValue('7');
 fireEvent.change(input, { target: { value: '' } }); expect(input).toHaveValue(''); fireEvent.blur(input); expect(input).toHaveValue('0');
 fireEvent.change(input, { target: { value: '1234' } }); expect(input).toHaveValue('1234');
 for (const value of ['-1', '1.5', 'abc']) { fireEvent.change(input, { target: { value } }); expect(input).toHaveValue('1234'); }
 expect(input).toHaveAttribute('inputmode', 'numeric');
});
it('preserves nonzero values and partial selection on focus', () => {
 render(<Field initial="1234" />); const input = screen.getByLabelText('Стежки') as HTMLInputElement;
 input.setSelectionRange(1, 3); fireEvent.focus(input); expect(input).toHaveValue('1234'); expect(input.selectionStart).toBe(1); expect(input.selectionEnd).toBe(3);
});
