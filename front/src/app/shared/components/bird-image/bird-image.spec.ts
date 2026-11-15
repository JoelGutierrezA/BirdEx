import { TestBed } from '@angular/core/testing';
import { BirdImage } from './bird-image';
import { Photo } from '../../models/photo';

describe('BirdImage fallback', () => {
  const photo: Photo = {
    src: '/images/birds/chucao.jpg',
    title: 'Chucao',
    author: 'Autor de prueba',
    sourceUrl: 'https://example.com/photo',
    license: 'CC BY 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    width: 1000,
    height: 667,
  };

  it('shows a labeled placeholder when there is no photograph', async () => {
    const fixture = TestBed.createComponent(BirdImage);
    fixture.componentRef.setInput('name', 'Chucao');
    await fixture.whenStable();
    expect(
      fixture.nativeElement.querySelector('[role="img"]').getAttribute('aria-label'),
    ).toContain('Chucao');
    expect(fixture.nativeElement.querySelector('img')).toBeNull();
  });

  it('falls back on image failure and recovers when its resource changes', async () => {
    const fixture = TestBed.createComponent(BirdImage);
    fixture.componentRef.setInput('name', 'Chucao');
    fixture.componentRef.setInput('photo', photo);
    await fixture.whenStable();
    fixture.nativeElement.querySelector('img').dispatchEvent(new Event('error'));
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('img')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Fotografía no disponible');
    fixture.componentRef.setInput('photo', { ...photo, src: '/images/birds/chincol.jpg' });
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('img')).toBeTruthy();
  });
});
