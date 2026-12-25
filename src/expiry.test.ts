import assert from 'node:assert/strict';
import { test } from 'node:test';
import { profileExpiry } from './expiry.ts';

test('the expiry comes from the profile, past the binary around it', () => {
  const plist = '<key>ExpirationDate</key>\n\t<date>2027-01-01T01:37:23Z</date>';
  const profile = Buffer.concat([Buffer.from([0x30, 0x82, 0xff, 0x00]), Buffer.from(plist), Buffer.from([0xfe, 0x80])]);
  assert.equal(profileExpiry(profile), Date.UTC(2027, 0, 1, 1, 37, 23));
  assert.equal(profileExpiry(Buffer.from('nothing here')), null);
});
