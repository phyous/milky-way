// Absolute scene positions in kly. Distance from the Sun in ly.
// Planets are ordered by orbital period. See SYSTEMS.md for sources and limits.
export const systems = [
  {
    id:'sun', name:'Solar System', star:'Sun', type:'G-type star', color:'#fff1ba',
    pos:[0,.02,26.6], distance:0,
    planets:[
      {name:'Mercury', days:87.97, au:.3871, radius:.383, kind:'rock', color:'#bca486', note:'Two years pass between one sunrise and the next.'},
      {name:'Venus', days:224.7, au:.7233, radius:.95, kind:'venus', color:'#edb971', note:'One backward turn on its axis takes longer than a year.'},
      {name:'Earth', days:365.256, au:1, radius:1, kind:'earth', color:'#498ad5', note:'Oceans cover about 71% of the surface.'},
      {name:'Mars', days:686.98, au:1.5237, radius:.532, kind:'mars', color:'#d57550', note:'Olympus Mons rises more than 20 km above the plains.'},
      {name:'Jupiter', days:4332.82, au:5.203, radius:10.973, kind:'gas', color:'#d9ab87', note:'The Great Red Spot is a storm wider than Earth.'},
      {name:'Saturn', days:10755.7, au:9.537, radius:9.14, kind:'rings', color:'#e5c98c', note:'Countless pieces of water ice form its bright rings.'},
      {name:'Uranus', days:30687, au:19.189, radius:3.981, kind:'ice', color:'#8bdadd', note:'Its spin axis tilts almost into the plane of its orbit.'},
      {name:'Neptune', days:60190, au:30.07, radius:3.865, kind:'ice', color:'#507fcf', note:'Winds here can exceed 2,000 km per hour.'}
    ]
  },
  {
    id:'trappist-1', name:'TRAPPIST-1', star:'TRAPPIST-1', type:'Ultracool red dwarf', color:'#ff9166',
    pos:[-.020905781,-.013864503,26.592273012], distance:40.54,
    planets:[
      {name:'TRAPPIST-1 b', days:1.510826, au:.01154, radius:1.116, kind:'rock', color:'#b7714a', note:'Webb measured a dayside temperature near 230 °C.'},
      {name:'TRAPPIST-1 c', days:2.421937, au:.0158, radius:1.097, kind:'rock', color:'#e1b18b', note:'It is 10% wider than Earth but 31% more massive.'},
      {name:'TRAPPIST-1 d', days:4.049219, au:.02227, radius:.788, kind:'rock', color:'#d58d6b', note:'Its size falls between those of Mars and Earth.'},
      {name:'TRAPPIST-1 e', days:6.101013, au:.02925, radius:.92, kind:'rock', color:'#c99980', note:'It orbits in the zone where surface water might stay liquid.'},
      {name:'TRAPPIST-1 f', days:9.20754, au:.03849, radius:1.045, kind:'rock', color:'#9cabb3', note:'For every two orbits here, planet e makes nearly three.'},
      {name:'TRAPPIST-1 g', days:12.352446, au:.04683, radius:1.129, kind:'rock', color:'#acbcca', note:'The largest of the seven is only 13% wider than Earth.'},
      {name:'TRAPPIST-1 h', days:18.772866, au:.06189, radius:.755, kind:'rock', color:'#c6d8db', note:'Mercury’s orbit is six times as wide as this outermost orbit.'}
    ]
  },
  {
    id:'kepler-90', name:'Kepler-90', star:'Kepler-90', type:'Sun-like star', color:'#fff2d4',
    pos:[-2.566187308,.932391870,26.113697272], distance:2766.63,
    planets:[
      {name:'Kepler-90 b', days:7.008151, au:.074, radius:1.31, kind:'rock', color:'#c17b51', note:'One year here lasts almost exactly an Earth week.'},
      {name:'Kepler-90 c', days:8.719375, au:.089, radius:1.19, kind:'rock', color:'#dcac7f', note:'This is the smallest of the eight known planets.'},
      {name:'Kepler-90 i', days:14.44912, au:.12014, radius:1.32, kind:'rock', color:'#ab8b80', note:'A neural network spotted its faint transits in Kepler data.'},
      {name:'Kepler-90 d', days:59.73667, au:.32, radius:2.87, kind:'ice', color:'#c9ae92', note:'It circles its star six times in about one Earth year.'},
      {name:'Kepler-90 e', days:91.93913, au:.42, radius:2.66, kind:'ice', color:'#a3c1c9', note:'It is the smallest of three sub-Neptunes in this system.'},
      {name:'Kepler-90 f', days:124.9144, au:.48, radius:2.88, kind:'ice', color:'#82adc9', note:'Its orbit is about half the size of Earth’s.'},
      {name:'Kepler-90 g', days:210.73514, au:.71704, radius:7.718, kind:'gas', color:'#e0bd92', note:'It spans almost twice Neptune’s diameter.'},
      {name:'Kepler-90 h', days:331.60296, au:.97062, radius:11.252, kind:'gas', color:'#cb8961', note:'This Jupiter-sized giant circles its star in under an Earth year.'}
    ]
  },
  {
    id:'proxima-centauri', name:'Proxima Centauri', star:'Proxima Centauri', type:'Red dwarf', color:'#ffa078',
    pos:[.003054912,.019857956,26.597057527], distance:4.244,
    planets:[
      {name:'Proxima Centauri d', days:5.12338, au:.02881, radius:null, kind:'rock', color:'#b48265', note:'Its minimum mass is about a quarter of Earth’s.'},
      {name:'Proxima Centauri b', days:11.18465, au:.04848, radius:null, kind:'rock', color:'#958884', note:'It lies in the habitable zone of the star closest to our Sun.'}
    ]
  },
  {
    id:'55-cancri', name:'55 Cancri', star:'55 Cancri A', type:'G-type star', color:'#ffdc9c',
    pos:[.009385160,.045100300,26.631094465], distance:41.05,
    planets:[
      {name:'55 Cancri e', days:.7365474, au:.01544, radius:1.875, kind:'rock', color:'#f5864c', note:'Its dayside may be a sea of molten rock.'},
      {name:'55 Cancri b', days:14.651552, au:.118, radius:null, kind:'gas', color:'#eec38f', note:'This giant has about four-fifths of Jupiter’s mass.'},
      {name:'55 Cancri c', days:44.3936, au:.247, radius:null, kind:'gas', color:'#a590bb', note:'Planet b makes about three orbits for each one here.'},
      {name:'55 Cancri f', days:260.58, au:.802, radius:null, kind:'gas', color:'#76b9bd', note:'It has more than twice Neptune’s mass.'},
      {name:'55 Cancri d', days:4799, au:5.6, radius:null, kind:'gas', color:'#d2a27c', note:'Nearly four Jupiters in mass, it takes 13 years to orbit.'}
    ]
  },
  {
    id:'hr-8799', name:'HR 8799', star:'HR 8799', type:'A-type star', color:'#d9e7ff',
    pos:[-.109284626,-.058260606,26.605277221], distance:134.52,
    planets:[
      {name:'HR 8799 e', days:20816, au:16.4, radius:13.1, kind:'gas', color:'#eda067', note:'Four telescopes worked together to probe its atmosphere.'},
      {name:'HR 8799 d', days:37000, au:24, radius:13, kind:'gas', color:'#cc7a55', note:'One orbit takes about a century.'},
      {name:'HR 8799 c', days:69000, au:38, radius:13, kind:'gas', color:'#e2b381', note:'It orbits about eight AU farther out than Neptune does.'},
      {name:'HR 8799 b', days:170000, au:68, radius:13, kind:'gas', color:'#bd8b84', note:'Telescopes have imaged this giant and all three inner planets.'}
    ]
  },
  {
    id:'sweeps-11', name:'SWEEPS-11', star:'SWEEPS-11', type:'Galactic bulge star', color:'#ffedc5',
    pos:[-.612234434,-1.264755845,-1.086738642], distance:27723,
    planets:[
      {name:'SWEEPS-11 b', days:1.796, au:.03, radius:12.67, kind:'gas', color:'#ec9f69', note:'Hubble caught this giant crossing a star in Sagittarius.'}
    ]
  },
  {
    id:'wasp-17', name:'WASP-17', star:'WASP-17', type:'F-type star', color:'#fcf5ef',
    pos:[.304285809,.443750712,25.383224342], distance:1323.89,
    planets:[
      {name:'WASP-17 b', days:3.73543, au:.0515, radius:20.96, kind:'gas', color:'#dcb6c9', note:'This giant orbits against the direction of its star’s spin.'}
    ]
  },
  {
    id:'kepler-16', name:'Kepler-16', star:'Kepler-16 A + B', type:'Binary stars', color:'#ffbb78',
    pos:[-.231881753,.093094956,26.570646572], distance:244.9,
    planets:[
      {name:'Kepler-16 b', days:228.776, au:.7048, radius:8.449, kind:'gas', color:'#ca9a7d', note:'It orbits a pair of stars, giving it two suns.'}
    ]
  }
];
