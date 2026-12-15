const path = require('path');

module.exports = {
  port: 8987,

  baseURL: 'http://localhost:8987',

  dbStrategy: 'sequelize',

  sequelize: {
    dialect: 'sqlite',
    storage: path.resolve(__dirname, 'test.sqlite'),
  },

  fileStrategy: 'local',

  local: {
    root: path.resolve(__dirname, '.files'),
    staticUrl: 'http://localhost:9999'
  },

  authStrategy: 'local',

  localAuth: [{
    displayName: 'Charlie',
    username: 'charlie',
    password: 'charlie',
    photo: 'https://pbs.twimg.com/profile_images/1219364727/charlie-support_400x400.png'
  }],

  adminIdentifiers: ['charlie'],

  sessionConfig: {
    type: null,
    secret: 'ThisIsForTesting',
  },

  organization: 'Test Company',

  // THIS GPG KEY IS USELESS, PLEASE DO NOT USE IT
  gpgSigningKey: `
-----BEGIN PGP PUBLIC KEY BLOCK-----

mQENBGsgMzwBCAC6EFBQY7bBrVUbRJxyYbecnboGO/NILznAf/P2eYIcUb7/cuhM
Z1Tja45Q9/TjuP09oJ5E63yBe968GD47g83cDswzJuXh9+XXt3XACvpTpWYxvERS
gc2qh1v3gun1DDXFsqcc9yq7kjZiGYELVJOmi2B+ObDefGTgrHQAylQHuD/1+orK
52+DO3BvRy5sOwVDxjOWaEjs5L80xb6nslfm3I69JTdz5W4a7VBD188AVRIbHusb
lwWGN/1LmgDmd7UjqdJU4W+He8fjlX3QP5YNZayfoehRR5USUpEcQL6kyJbpxBl+
BBqpdmBvM+8YiQ6t9CS75qc/Llwp+pqGpjFvABEBAAG0I0R1bW15IE51Y2xldXMg
PGR1bW15QGR1bW15LmV4YW1wbGU+iQFOBBMBCgA4FiEEC/CTtz5AvkScEO6frlIE
YYgHpqQFAmsgMzwCGwMFCwkIBwIGFQoJCAsCBBYCAwECHgECF4AACgkQrlIEYYgH
pqRzqAgAsPuDecKdiMY+UGbBQinUUvA5SzdaERbejiKdvJeO21Zzzb48N9TGxG6B
7PIGmxM6NNz/Q8cAYzOIWN+rxJmGqVgIaXsVeucgj1HY8Fa9pGtrtpxy6WkbAYOZ
kwgBZadvA9Iqy0mvRh8HARJ5ckATVLJ2Tvsr1CEDzoNiY7m2pjXesUsboOVxud3S
ihDXJ2OPakaaKIyppKfexPaOAM7PHP/wRVP7V3IzVMb+7NIEtmZopWJ0yke+dgxq
VNgaW6UfgVf0KiWre4ApUFN5Tm3zLyL2BmQ640MR8G2Kq7XkSvJF36E0UTbOC/ta
6sHOoIBWx+jpNCoemrw5mn4eSeG/xA==
=i7jc
-----END PGP PUBLIC KEY BLOCK-----
-----BEGIN PGP PRIVATE KEY BLOCK-----

lQOYBGsgMzwBCAC6EFBQY7bBrVUbRJxyYbecnboGO/NILznAf/P2eYIcUb7/cuhM
Z1Tja45Q9/TjuP09oJ5E63yBe968GD47g83cDswzJuXh9+XXt3XACvpTpWYxvERS
gc2qh1v3gun1DDXFsqcc9yq7kjZiGYELVJOmi2B+ObDefGTgrHQAylQHuD/1+orK
52+DO3BvRy5sOwVDxjOWaEjs5L80xb6nslfm3I69JTdz5W4a7VBD188AVRIbHusb
lwWGN/1LmgDmd7UjqdJU4W+He8fjlX3QP5YNZayfoehRR5USUpEcQL6kyJbpxBl+
BBqpdmBvM+8YiQ6t9CS75qc/Llwp+pqGpjFvABEBAAEAB/wIQM7/Md0abDDZO8rg
u/rkBI8K1b/t1MJwCnzs0uj1jp61QAiT0wWN7OhsKQOA0mTRRf2fOv7T04XGvCCO
jUMlXraqEjCiPFfCoM2lThdafHyy+hHhwwY3aTeoG/N6vibodQs6mrAXj92/rjfu
I7tE6OvHzZFN3SCwYpXmrxLZILyyK4dvZcQhRfM7RJqU12jBxbTL2vGr7PiQW+sz
mCZ5FAKKMZ9oO21rvFxkbSdNKqBXaAU0aWOSAroGl8iBIAqrlINOnWdLcGvyChwq
Rp7y7jHrqv5gFLFVrVvGMqdkmUIjgUaLfHaTO3VbITkgYRMrLD5/AlGL2/Yq1R3D
tItJBADKCOaIe3lJZxpvRuyBYz538vk1+O2taoJTc1ZijJt//n1tJ7oY+p82db0A
joldmtsn9DGGZE3jT1mDaMeWCW8VzUoYihB8i8bSZa4lw5yNcKGEVBw+xXFDxzS2
ITsBm6hfqxEmV0T9AuJl3Ci4hI7HR2/nK6G0txYrkX2IdfOtewQA68NQ+8zQjqM2
AdfKcQZYb/l9PkrPdD6bcVzS/4GQXWQ78IO0EhHQgd5F4CaYhzU5Ucy3+ScS42PX
3kACfc4aV1W9yYtZGlyDbvqCJCVmx08U7LAvnuJPMR4kr0COAiSh3jvYMjnEe3cF
Wj9VKe6TuZjDrNpvWFEvs0y6qYzAV50EAMu7UQNL53RvDemk7hjofByuElbQGCte
zhgi5IjJOaoXEJvy4Flxiss5VKJQMnDw4U+UXyCj9ZpfTcU9URRwZXhWgiQSJh02
7HYJg2r0O0XzXN6G8YJcJSPU3aC5WERLBMiz08Ug06AX4NAGLUepKjQEZuAZ2rV1
fEs3qOIBYGLMOP+0I0R1bW15IE51Y2xldXMgPGR1bW15QGR1bW15LmV4YW1wbGU+
iQFOBBMBCgA4FiEEC/CTtz5AvkScEO6frlIEYYgHpqQFAmsgMzwCGwMFCwkIBwIG
FQoJCAsCBBYCAwECHgECF4AACgkQrlIEYYgHpqRzqAgAsPuDecKdiMY+UGbBQinU
UvA5SzdaERbejiKdvJeO21Zzzb48N9TGxG6B7PIGmxM6NNz/Q8cAYzOIWN+rxJmG
qVgIaXsVeucgj1HY8Fa9pGtrtpxy6WkbAYOZkwgBZadvA9Iqy0mvRh8HARJ5ckAT
VLJ2Tvsr1CEDzoNiY7m2pjXesUsboOVxud3SihDXJ2OPakaaKIyppKfexPaOAM7P
HP/wRVP7V3IzVMb+7NIEtmZopWJ0yke+dgxqVNgaW6UfgVf0KiWre4ApUFN5Tm3z
LyL2BmQ640MR8G2Kq7XkSvJF36E0UTbOC/ta6sHOoIBWx+jpNCoemrw5mn4eSeG/
xA==
=6rpQ
-----END PGP PRIVATE KEY BLOCK-----
`
};
