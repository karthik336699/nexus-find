import { z } from 'zod';
export const registerSchema=z.object({name:z.string().min(2),email:z.string().email(),password:z.string().min(10)});
export const loginSchema=z.object({email:z.string().email(),password:z.string().min(1)});
export const itemSchema=z.object({type:z.enum(['lost','found']),category:z.string(),title:z.string().min(3),description:z.string().min(10),location:z.object({type:z.literal('Point'),coordinates:z.tuple([z.number(),z.number()])}),eventAt:z.string().datetime(),serial:z.string().optional(),uniqueMarks:z.string().optional(),challengeAnswers:z.array(z.string()).optional()});
export const verifySchema=z.object({answers:z.array(z.string()).min(1)});
