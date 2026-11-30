/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Tablet_Napper_No_Upcoming_SleepInputs */



/**
* | output |
* | --- |
* | "No upcoming sleep scheduled" |
*
* @param {Tablet_Napper_No_Upcoming_SleepInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const tablet_napper_no_upcoming_sleep = /** @type {((inputs?: Tablet_Napper_No_Upcoming_SleepInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Tablet_Napper_No_Upcoming_SleepInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Brak zaplanowanego snu")
	return /** @type {LocalizedString} */ ("No upcoming sleep scheduled")
});