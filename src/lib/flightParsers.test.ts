import { describe, expect, it } from 'vitest';
import {
  normalizeFlightPriceToman,
  parseCharterBoardPrice,
  parseMrBilitApiPrice,
  parsePatehApiPrice,
  parsePatehSsrPrice,
  parseRespinaSsrPrice,
  parseSafarmarketApiPrice,
  selectBestFlightQuote,
  type FlightProviderQuote,
} from './flightParsers';

describe('Multi-Source Flight Fare Parsers (v7.1.0)', () => {
  it('normalizes thousands-of-Toman, Toman, Rial, and Persian digits with sanity bounds', () => {
    expect(normalizeFlightPriceToman('11,255', 'thousands_toman')).toBe(11_255_000);
    expect(normalizeFlightPriceToman('۱۱,۲۵۵', 'thousands_toman')).toBe(11_255_000);
    expect(normalizeFlightPriceToman(110_890_000, 'rial')).toBe(11_089_000);
    expect(normalizeFlightPriceToman('141600000', 'rial')).toBe(14_160_000);
    expect(normalizeFlightPriceToman(15_500_000, 'toman')).toBe(15_500_000);
    expect(normalizeFlightPriceToman(120, 'auto')).toBeNull();
    expect(normalizeFlightPriceToman(999_999_999_999, 'rial')).toBeNull();
  });

  it('parses Charter724 & KishZoom HTML even with nested <span class="charteri"></span>', () => {
    const html = `
      <a class="line" href="Ticket-Tehran-Najaf.html" title="تهران نجف">
        <span class="city">نجف</span>
        <span class="price">
          11,255
          <span class="charteri"></span>
        </span>
      </a>
    `;
    expect(parseCharterBoardPrice(html, 'Ticket-Tehran-Najaf.html')).toBe(11_255_000);
    expect(parseCharterBoardPrice(html, 'Ticket-Najaf-Tehran.html')).toBeNull();
  });

  it('parses Pateh Schema.org lowPrice in Rials to Toman', () => {
    const html = `{"@type":"AggregateOffer","lowPrice":110890000,"highPrice":241070000}`;
    expect(parsePatehSsrPrice(html)).toBe(11_089_000);
  });

  it('parses Respina24 calendar min_price JSON to Toman', () => {
    const html = `{"min_price":"140700000"},{"min_price":"114570000"},{"min_price":"121510000"}`;
    expect(parseRespinaSsrPrice(html)).toBe(11_457_000);
  });

  it('parses MrBilit JSON API flights and extracts cheapest airline', () => {
    const apiPayload = {
      Flights: [
        {
          Segments: [{ Legs: [{ Airline: { PersianTitle: 'تابان' } }] }],
          Prices: [{ PassengerFares: [{ TotalFare: 188_790_000 }] }],
        },
        {
          Segments: [{ Legs: [{ Airline: { PersianTitle: 'کاسپین' } }] }],
          Prices: [{ PassengerFares: [{ TotalFare: 169_911_000 }] }],
        },
      ],
    };
    expect(parseMrBilitApiPrice(apiPayload)).toEqual({
      priceToman: 16_991_100,
      airlineFa: 'کاسپین',
    });
  });

  it('parses Safarmarket meta-search JSON API', () => {
    const apiPayload = {
      code: 200,
      result: {
        flights: [
          { providers: [{ price: 213_598_000 }, { price: 171_165_650 }] },
        ],
      },
    };
    expect(parseSafarmarketApiPrice(apiPayload)).toEqual({
      priceToman: 17_116_565,
      providersCount: 2,
    });
  });

  it('parses Pateh live bridge JSON API while skipping sold-out items', () => {
    const apiPayload = {
      items: [
        { is_sold_out: true, fare: 80_000_000, depart: [{ airline_info: { name: 'ناموجود' } }] },
        { is_sold_out: false, fare: 144_640_000, depart: [{ airline_info: { name: 'کاسپین' } }] },
      ],
    };
    expect(parsePatehApiPrice(apiPayload)).toEqual({
      priceToman: 14_464_000,
      airlineFa: 'کاسپین',
    });
  });

  it('selects lowest verified quote and rejects extreme low outlier when 3+ quotes exist', () => {
    const quotes: FlightProviderQuote[] = [
      { providerId: 'bad', providerLabelFa: 'خطا', priceToman: 2_500_000, dateHintFa: '', bookingUrl: 'https://a.test', kind: 'calendar_floor' },
      { providerId: 'pateh', providerLabelFa: 'پته', priceToman: 11_089_000, dateHintFa: '', bookingUrl: 'https://pateh.com', kind: 'calendar_floor' },
      { providerId: 'charter724', providerLabelFa: 'چارتر۷۲۴', priceToman: 11_255_000, dateHintFa: '', bookingUrl: 'https://charter724.com', kind: 'calendar_floor' },
      { providerId: 'respina', providerLabelFa: 'رسپینا۲۴', priceToman: 11_457_000, dateHintFa: '', bookingUrl: 'https://respina24.ir', kind: 'calendar_floor' },
    ];
    const result = selectBestFlightQuote(quotes);
    expect(result.best?.providerId).toBe('pateh');
    expect(result.best?.priceToman).toBe(11_089_000);
    expect(result.validQuotes.map((q) => q.providerId)).toEqual(['pateh', 'charter724', 'respina']);
  });
});
