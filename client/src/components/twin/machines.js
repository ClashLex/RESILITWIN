import { ASSETS } from '../../utils/telemetry.js';
import { buildCompressor } from './models/compressor.js';
import { buildMotor } from './models/motor.js';
import { buildPump } from './models/pump.js';

const machines = {
  'Motor MK7': {
    build: buildMotor,
    parts: [
      ['stator', 'Stator housing', 'The cast housing encloses the stationary windings and supports the end shields.'],
      ['fins', 'Cooling fins', 'The fins increase the surface area that transfers heat to passing air.'],
      ['drive-end', 'Drive-end bearing', 'The bearing behind the drive-end shield supports the shaft that delivers torque.'],
      ['fan', 'Non-drive-end cover', 'The cover protects the fan and directs cooling air over the housing.'],
      ['terminals', 'Terminal box', 'The covered box houses the motor cable connections.'],
      ['base', 'Mounting baseplate', 'The feet and baseplate support the motor and maintain its alignment.'],
    ],
  },
  'Compressor CX2': {
    build: buildCompressor,
    viewingAngle: -0.66,
    parts: [
      ['head-1', 'Cylinder head — stage 1', 'The first head contains the valves for the initial compression stage.'],
      ['head-2', 'Cylinder head — stage 2', 'The second stage compresses the air further after it passes through the intercooler.'],
      ['intercooler', 'Intercooler', 'The cooling path removes heat from the compressed air between stages.'],
      ['crankcase', 'Crankcase', 'The crankcase supports the crankshaft and contains the lubricated drive mechanism.'],
      ['flywheel', 'Flywheel', 'The flywheel smooths the cyclic load of the reciprocating mechanism.'],
      ['base', 'Mounting skid', 'The skid supports the compressor assembly and provides mounting points.'],
    ],
  },
  'Pump PX1': {
    build: buildPump,
    viewingAngle: -0.48,
    parts: [
      ['volute', 'Volute casing', 'The widening passage collects flow leaving the impeller and leads it to the discharge.'],
      ['inlet', 'Suction flange', 'Liquid enters along the shaft axis through the suction connection.'],
      ['outlet', 'Discharge flange', 'The discharge connection carries flow from the casing into the outlet piping.'],
      ['bearing', 'Bearing bracket', 'The bearing bracket supports the shaft and keeps it aligned with the casing.'],
      ['coupling', 'Flexible coupling', 'The coupling transfers torque to the shaft. It is shown exposed for inspection.'],
      ['base', 'Mounting baseplate', 'The mounting structure supports the casing and bearing bracket on a common base.'],
    ],
  },
};

const metadata = Object.fromEntries(Object.entries(machines).map(([machine, { build, parts, viewingAngle = 0.68 }]) => [
  machine,
  {
    code: ASSETS[machine].id,
    kind: ASSETS[machine].type,
    location: ASSETS[machine].location,
    build,
    viewingAngle,
    components: parts.map(([, label]) => label),
    parts: parts.map(([id, label, description]) => ({ id, label, description })),
  },
]));

export function twinMetaFor(machine) {
  return Object.hasOwn(metadata, machine) ? metadata[machine] : metadata['Motor MK7'];
}
