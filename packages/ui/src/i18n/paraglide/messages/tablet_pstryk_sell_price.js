/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Tablet_Pstryk_Sell_PriceInputs */



/**
* | output |
* | --- |
* | "Sell price" |
*
* @param {Tablet_Pstryk_Sell_PriceInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const tablet_pstryk_sell_price = /** @type {((inputs?: Tablet_Pstryk_Sell_PriceInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Tablet_Pstryk_Sell_PriceInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Cena sprzedaży")
	return /** @type {LocalizedString} */ ("Sell price")
});