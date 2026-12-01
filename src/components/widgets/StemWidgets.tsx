import { WidgetDefinition } from './widget.types';
import { ARITHMETIC_COMPARISON_WIDGETS } from './stem/ArithmeticComparisonWidgets';
import { GEOMETRY_AND_MEASURE_WIDGETS } from './stem/GeometryAndMeasureWidgets';
import { FRACTIONS_AND_ALGEBRA_WIDGETS } from './stem/FractionsAndAlgebraWidgets';
import { PHYSICS_SCALE_AND_VECTOR_WIDGETS } from './stem/PhysicsScaleAndVectorWidgets';

export const STEM_WIDGETS: Record<string, WidgetDefinition> = {
  ...ARITHMETIC_COMPARISON_WIDGETS,
  ...GEOMETRY_AND_MEASURE_WIDGETS,
  ...FRACTIONS_AND_ALGEBRA_WIDGETS,
  ...PHYSICS_SCALE_AND_VECTOR_WIDGETS,
};
