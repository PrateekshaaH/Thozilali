"""
Seed data script to populate realistic demo data in the database.
Ensures idempotency: tops up every category to exactly 10 active provider profiles.
Running the script multiple times will never exceed 10 active profiles per category.

Usage:
    cd backend
    .\\venv\\Scripts\\python.exe seed_data.py
"""

import sys
import os
from datetime import datetime, timedelta, timezone

from database import SessionLocal
from models import User, Category, Profile, Booking, Review


def seed_data():
    db = SessionLocal()
    try:
        print("Starting idempotent data seeding...")

        # -------------------------------------------------------------
        # 1. Categories Creation & Verification
        # -------------------------------------------------------------
        categories_spec = [
            {"category_name": "Electrical", "category_type": "Blue Collar"},
            {"category_name": "Plumbing", "category_type": "Blue Collar"},
            {"category_name": "Tailoring", "category_type": "Skilled Trade"},
            {"category_name": "Cooking", "category_type": "Domestic Services"},
            {"category_name": "Tutoring", "category_type": "Education"},
            {"category_name": "Painting", "category_type": "Home Maintenance"},
            {"category_name": "Mechanics", "category_type": "Automotive"},
            {"category_name": "Cleaning", "category_type": "Domestic Services"},
            {"category_name": "Delivery", "category_type": "Logistics"},
        ]

        existing_categories = db.query(Category).all()
        category_map = {c.category_name.strip().lower(): c for c in existing_categories}

        created_categories = []
        for cat_data in categories_spec:
            norm_name = cat_data["category_name"].strip().lower()
            if norm_name not in category_map:
                new_cat = Category(
                    category_name=cat_data["category_name"],
                    category_type=cat_data["category_type"],
                )
                db.add(new_cat)
                db.flush()
                category_map[norm_name] = new_cat
                created_categories.append(new_cat)

        db.commit()
        if created_categories:
            print(f"Created {len(created_categories)} missing categories: {[c.category_name for c in created_categories]}")
        else:
            print("All required categories already exist.")

        # -------------------------------------------------------------
        # 2. Fake Phone Generator (Reserved 90000 00001 pattern, 10 digits)
        # -------------------------------------------------------------
        existing_phones = {u.phone_number for u in db.query(User).all()}
        phone_counter = 9000000001

        def get_next_fake_phone() -> str:
            nonlocal phone_counter
            while True:
                candidate = f"{phone_counter:010d}"
                phone_counter += 1
                if candidate not in existing_phones:
                    existing_phones.add(candidate)
                    return candidate

        # -------------------------------------------------------------
        # 3. Ensure Demo Customers for Reviews
        # -------------------------------------------------------------
        demo_customers = db.query(User).filter(User.user_type == "customer").all()
        if len(demo_customers) < 4:
            fallback_customers_data = [
                {"full_name": "Anitha Senthilkumar", "email": "anitha.sk@example.com"},
                {"full_name": "Karthik Subramanian", "email": "karthik.sub@example.com"},
                {"full_name": "Meenakshi Ramesh", "email": "meena.ramesh@example.com"},
                {"full_name": "Balaji Sundaram", "email": "balaji.sundar@example.com"},
            ]
            for c_info in fallback_customers_data:
                cust = User(
                    full_name=c_info["full_name"],
                    phone_number=get_next_fake_phone(),
                    email=c_info["email"],
                    user_type="customer",
                )
                db.add(cust)
                db.flush()
                demo_customers.append(cust)
            db.commit()

        # -------------------------------------------------------------
        # 4. Realistic Provider Pools with Tamil Names & Trichy Localities
        # -------------------------------------------------------------
        provider_catalog = {
            "electrical": [
                {
                    "full_name": "Senthil Nathan",
                    "title": "Master Electrician & Inverter Specialist",
                    "description": "Certified electrician in Thillai Nagar. Over 10 years experience handling home rewiring, inverter backup, and 3-phase connections.",
                    "hourly_rate": 380.0,
                    "fixed_rate": None,
                    "experience_years": 10,
                },
                {
                    "full_name": "Murugan Periyasamy",
                    "title": "Home Electrical & Appliance Technician",
                    "description": "Available across Cantonment and TVS Tolgate. Quick fixes for MCB tripping, geyser installation, and ceiling fan repairs.",
                    "hourly_rate": 320.0,
                    "fixed_rate": None,
                    "experience_years": 7,
                },
                {
                    "full_name": "Karthik Selvam",
                    "title": "Domestic & Commercial Wiring Contractor",
                    "description": "Serving KK Nagar and Crawford areas. Specializing in LED recessed lighting, modular switchboard upgrades, and safety earthing.",
                    "hourly_rate": 420.0,
                    "fixed_rate": None,
                    "experience_years": 9,
                },
                {
                    "full_name": "Palanivel Karuppiah",
                    "title": "Industrial & Domestic Electrician",
                    "description": "Based near Ponmalai (Golden Rock). Expert in motor pump wiring, starter box repairs, and industrial panel box troubleshooting.",
                    "hourly_rate": 360.0,
                    "fixed_rate": None,
                    "experience_years": 12,
                },
                {
                    "full_name": "Anbarasan Manickam",
                    "title": "Lighting & Home Automation Expert",
                    "description": "Covering Srirangam and Melachinthamani. Smart lighting installation, decorative chandelier fitting, and energy-saving audits.",
                    "hourly_rate": 450.0,
                    "fixed_rate": None,
                    "experience_years": 6,
                },
                {
                    "full_name": "Saravanan Balakrishnan",
                    "title": "Emergency Electrician & Wiring Repairs",
                    "description": "Woraiyur area specialist. Prompt on-call service for power failures, short circuits, and meter board troubleshooting.",
                    "hourly_rate": 350.0,
                    "fixed_rate": None,
                    "experience_years": 8,
                },
                {
                    "full_name": "Thangavel Pandian",
                    "title": "Solar & Inverter Technician",
                    "description": "Ariyamangalam and Kattur. Expert in rooftop solar panel maintenance, UPS battery setups, and agricultural pump wiring.",
                    "hourly_rate": 400.0,
                    "fixed_rate": None,
                    "experience_years": 11,
                },
                {
                    "full_name": "Selvaraj Ramasamy",
                    "title": "Switchgear & Cable Laying Specialist",
                    "description": "Serving Edamalaipatti Pudur and Subramaniapuram. Heavy duty electrical fittings, changeover switches, and conduit wiring.",
                    "hourly_rate": 340.0,
                    "fixed_rate": None,
                    "experience_years": 5,
                },
                {
                    "full_name": "Kulanthaivel Chinnasamy",
                    "title": "Residential Electrician & Appliance Repair",
                    "description": "Ramalinga Nagar and Khajamalai. AC electrical points, microwave lines, and home theater wiring.",
                    "hourly_rate": 300.0,
                    "fixed_rate": None,
                    "experience_years": 4,
                },
                {
                    "full_name": "Manikandan Alagappan",
                    "title": "Licensed Electrical Contractor",
                    "description": "Serving Thiruverumbur and industrial belt. High and low voltage installations, safety certification assistance.",
                    "hourly_rate": 480.0,
                    "fixed_rate": None,
                    "experience_years": 14,
                },
            ],
            "plumbing": [
                {
                    "full_name": "Muthuraman Chidambaram",
                    "title": "Senior Plumber & Pipeline Contractor",
                    "description": "Experienced plumber based in Cantonment. Comprehensive bathroom fitting, CPVC/UPVC pipe laying, and overhead water tank cleaning.",
                    "hourly_rate": 350.0,
                    "fixed_rate": None,
                    "experience_years": 12,
                },
                {
                    "full_name": "Balamurugan Ganesan",
                    "title": "Bathroom Fittings & Leakage Specialist",
                    "description": "Serving Thillai Nagar and Woraiyur. Expert repair of dripping taps, concealed pipeline leakages, and flush tank repairs.",
                    "hourly_rate": 300.0,
                    "fixed_rate": None,
                    "experience_years": 8,
                },
                {
                    "full_name": "Arumugam Thangaraj",
                    "title": "Motor Pump & Borewell Plumbing Specialist",
                    "description": "Operating in KK Nagar and Kattur. Submersible pump repairs, automatic water level controller fitting, and pressure booster pumps.",
                    "hourly_rate": 400.0,
                    "fixed_rate": None,
                    "experience_years": 11,
                },
                {
                    "full_name": "Sivakumar Marimuthu",
                    "title": "Sanitaryware & Drainage Specialist",
                    "description": "Based in Srirangam. Clogged drain cleaning, sewer line unclogging, and kitchen sink trap replacement.",
                    "hourly_rate": 320.0,
                    "fixed_rate": None,
                    "experience_years": 7,
                },
                {
                    "full_name": "Soundararajan Govindan",
                    "title": "Overhead Tank & Solar Water Heater Plumber",
                    "description": "Covering Ponmalai and Ariyamangalam. Solar water heater connections, pipeline insulation, and terrace water proofing checks.",
                    "hourly_rate": 360.0,
                    "fixed_rate": None,
                    "experience_years": 9,
                },
                {
                    "full_name": "Ilango Subramaniam",
                    "title": "Emergency Plumbing & Tap Repairs",
                    "description": "Palakkarai and Melachinthamani. Prompt response for pipe burst emergencies, angle valve replacements, and shower repairs.",
                    "hourly_rate": 280.0,
                    "fixed_rate": None,
                    "experience_years": 5,
                },
                {
                    "full_name": "Vijayan Jayaraman",
                    "title": "Modern Bathroom Renovation Plumber",
                    "description": "Thiruverumbur and TVS Tolgate. Jaguar and Kohler premium fittings, wall hung commode installation, and jacuzzi piping.",
                    "hourly_rate": 450.0,
                    "fixed_rate": None,
                    "experience_years": 13,
                },
                {
                    "full_name": "Shakthivel Veerappan",
                    "title": "Borewell & Sump Pipeline Expert",
                    "description": "Edamalaipatti Pudur and Crawford. Deep sump cleaning, suction pipe connections, and foot valve servicing.",
                    "hourly_rate": 330.0,
                    "fixed_rate": None,
                    "experience_years": 6,
                },
                {
                    "full_name": "Kannan Ramachandran",
                    "title": "Residential Water Pipeline Technician",
                    "description": "Ramalinga Nagar and Khajamalai. Water softener filter installation, RO pipeline connections, and washing machine inlets.",
                    "hourly_rate": 310.0,
                    "fixed_rate": None,
                    "experience_years": 4,
                },
                {
                    "full_name": "Dhanasekaran Moorthy",
                    "title": "Master Plumber & Pipe Fitter",
                    "description": "Subramaniapuram and Cantonment. Industrial pipeline welding, fire safety sprinkler lines, and multi-story plumbing.",
                    "hourly_rate": 420.0,
                    "fixed_rate": None,
                    "experience_years": 15,
                },
            ],
            "tailoring": [
                {
                    "full_name": "Meenakshi Sundaram",
                    "title": "Bridal Blouse & Aari Embroidery Designer",
                    "description": "Thillai Nagar boutique designer with 14 years expertise. Custom bridal blouses, intricate zardosi, hand Aari work, and wedding lehengas.",
                    "hourly_rate": 450.0,
                    "fixed_rate": None,
                    "experience_years": 14,
                },
                {
                    "full_name": "Dhanalakshmi Shanmugam",
                    "title": "Churidar & Salwar Suit Specialist",
                    "description": "Based in Srirangam. Perfect fitting churidars, Anarkalis, kurtis, and designer neck patterns delivered on schedule.",
                    "hourly_rate": 280.0,
                    "fixed_rate": None,
                    "experience_years": 9,
                },
                {
                    "full_name": "Revathi Srinivasan",
                    "title": "Women's Designer Wear & Alterations",
                    "description": "KK Nagar. Custom pattern cutting, western dresses, saree kuchu work, and quick alteration services.",
                    "hourly_rate": 300.0,
                    "fixed_rate": None,
                    "experience_years": 7,
                },
                {
                    "full_name": "Kalaiselvi Nallathambi",
                    "title": "Traditional & Contemporary Ladies Tailor",
                    "description": "Woraiyur. Specializing in silk saree fall-pico, blouse alterations, petticoats, and school uniforms.",
                    "hourly_rate": 250.0,
                    "fixed_rate": None,
                    "experience_years": 11,
                },
                {
                    "full_name": "Gomathi Natarajan",
                    "title": "Boutique Tailor & Maggam Work Artist",
                    "description": "Cantonment area. Designer party wear, bridal lehenga fitting, and stone work embellishments.",
                    "hourly_rate": 400.0,
                    "fixed_rate": None,
                    "experience_years": 8,
                },
                {
                    "full_name": "Jayanthi Chelladurai",
                    "title": "Gentlemen's Suit & Shirt Master",
                    "description": "Palakkarai. Bespoke two-piece suits, safari suits, formal trousers, and crisp cotton shirts.",
                    "hourly_rate": 350.0,
                    "fixed_rate": None,
                    "experience_years": 15,
                },
                {
                    "full_name": "Vasanthi Pitchai",
                    "title": "Kids Wear & Frock Tailoring Specialist",
                    "description": "Ponmalai. Pattu pavadai for kids, birthday gowns, baptism dresses, and costume tailoring.",
                    "hourly_rate": 260.0,
                    "fixed_rate": None,
                    "experience_years": 6,
                },
                {
                    "full_name": "Bhuvaneswari Alagar",
                    "title": "Fast Alterations & Custom Tailoring",
                    "description": "Melachinthamani and Kattur. Express stitching for festive seasons, saree tassels, and readymade dress adjustments.",
                    "hourly_rate": 240.0,
                    "fixed_rate": None,
                    "experience_years": 5,
                },
                {
                    "full_name": "Karpagam Somasundaram",
                    "title": "Master Pattern Maker & Dressmaker",
                    "description": "TVS Tolgate and Ariyamangalam. High fashion garment stitching, designer gowns, and traditional Madisar blouses.",
                    "hourly_rate": 380.0,
                    "fixed_rate": None,
                    "experience_years": 12,
                },
                {
                    "full_name": "Latha Venkatesh",
                    "title": "Custom Blouse & Saree Pre-Pleating Expert",
                    "description": "Ramalinga Nagar. Doorstep saree draping, pre-pleating, box folding, and designer sleeve stitching.",
                    "hourly_rate": 320.0,
                    "fixed_rate": None,
                    "experience_years": 8,
                },
            ],
            "cooking": [
                {
                    "full_name": "Chellammal Vadivel",
                    "title": "Traditional Chettinad & Brahmin Cook",
                    "description": "Srirangam based home chef with 18 years culinary heritage. Authentic South Indian meals, Chettinad gravies, sambar, and rasam varieties.",
                    "hourly_rate": 450.0,
                    "fixed_rate": None,
                    "experience_years": 18,
                },
                {
                    "full_name": "Kasthuri Rengarajan",
                    "title": "Authentic South Indian Vegetarian Chef",
                    "description": "Thillai Nagar. Satvik vegetarian cooking, tiffin varieties, traditional festival sweets, and daily lunchbox prep.",
                    "hourly_rate": 350.0,
                    "fixed_rate": None,
                    "experience_years": 12,
                },
                {
                    "full_name": "Selvi Maruthamuthu",
                    "title": "Non-Veg Feast & Biryani Specialist",
                    "description": "Palakkarai. Famous for Trichy style mutton biryani, country chicken sukka, fish curry, and prawn thokku.",
                    "hourly_rate": 500.0,
                    "fixed_rate": None,
                    "experience_years": 10,
                },
                {
                    "full_name": "Muthulakshmi Karuppan",
                    "title": "Home Catering & Small Party Cook",
                    "description": "KK Nagar. Delicious spread for housewarmings, birthday parties, up to 100 guests. Hygienic and tasty.",
                    "hourly_rate": 400.0,
                    "fixed_rate": None,
                    "experience_years": 14,
                },
                {
                    "full_name": "Alamelu Viswanathan",
                    "title": "Daily Home Meals & Diet Food Cook",
                    "description": "Cantonment. Healthy, low-oil millet meals, diabetic-friendly diets, soups, and traditional poriyal varieties.",
                    "hourly_rate": 300.0,
                    "fixed_rate": None,
                    "experience_years": 8,
                },
                {
                    "full_name": "Packiam Durairaj",
                    "title": "Traditional Feast & Sweet Maker",
                    "description": "Woraiyur. Traditional sweets like Mysore pak, laddu, jangiri, adhirasam, and savory snacks for functions.",
                    "hourly_rate": 420.0,
                    "fixed_rate": None,
                    "experience_years": 15,
                },
                {
                    "full_name": "Vijayalakshmi Thangavel",
                    "title": "South & North Indian Multi-Cuisine Cook",
                    "description": "TVS Tolgate. Chapati, parotta, paneer gravies, along with authentic Tamil home-style meals.",
                    "hourly_rate": 360.0,
                    "fixed_rate": None,
                    "experience_years": 9,
                },
                {
                    "full_name": "Shanthi Ganesan",
                    "title": "Tiffin & Evening Snacks Specialist",
                    "description": "Ariyamangalam. Soft idlis, crispy dosas, vada, kuzhi paniyaram, and homemade podi varieties.",
                    "hourly_rate": 280.0,
                    "fixed_rate": None,
                    "experience_years": 7,
                },
                {
                    "full_name": "Malathi Sridhar",
                    "title": "Brahmin Home Style Daily Cook",
                    "description": "Srirangam Melur. Pure vegetarian nitya-vidhi samayal, morkuzhambu, vathakuzhambu, and kootu specialties.",
                    "hourly_rate": 380.0,
                    "fixed_rate": None,
                    "experience_years": 11,
                },
                {
                    "full_name": "Valliammai Sokkalingam",
                    "title": "Traditional Kongu & Chettinad Cook",
                    "description": "Edamalaipatti Pudur. Nattu kozhi soup, seeraga samba biryani, and handmade masala curries.",
                    "hourly_rate": 440.0,
                    "fixed_rate": None,
                    "experience_years": 13,
                },
            ],
            "tutoring": [
                {
                    "full_name": "Sridhar Ramamurthy",
                    "title": "CBSE & State Board Mathematics Tutor",
                    "description": "Thillai Nagar. 12 years tutoring Class 9-12 students. Conceptual problem solving, calculus, and board exam toppers guide.",
                    "hourly_rate": 500.0,
                    "fixed_rate": None,
                    "experience_years": 12,
                },
                {
                    "full_name": "Geetha Swaminathan",
                    "title": "Physics & Chemistry Specialist",
                    "description": "KK Nagar. MSc BEd qualified teacher. Laboratory concepts, numericals, and NEET physics preparation for high schoolers.",
                    "hourly_rate": 480.0,
                    "fixed_rate": None,
                    "experience_years": 10,
                },
                {
                    "full_name": "Natarajan Devarajan",
                    "title": "High School Biology & NEET Foundation",
                    "description": "Cantonment. In-depth botany and zoology coaching with visual mnemonics and weekly mock tests.",
                    "hourly_rate": 450.0,
                    "fixed_rate": None,
                    "experience_years": 14,
                },
                {
                    "full_name": "Anuradha Kalyanasundaram",
                    "title": "English Grammar & Spoken Communication",
                    "description": "Srirangam. Cambridge certified trainer. School curriculum English, essay writing, and public speaking confidence.",
                    "hourly_rate": 350.0,
                    "fixed_rate": None,
                    "experience_years": 8,
                },
                {
                    "full_name": "Vigneshwaran Chandran",
                    "title": "Computer Science & Python Tutor",
                    "description": "Woraiyur. Teaching Class 11-12 computer science, Python coding, data structures, and SQL basics.",
                    "hourly_rate": 400.0,
                    "fixed_rate": None,
                    "experience_years": 6,
                },
                {
                    "full_name": "Deepa Lakshmanan",
                    "title": "Primary & Middle School All Subjects Tutor",
                    "description": "TVS Tolgate. Patient and encouraging tutor for classes 1-8. Homework help, handwriting improvement, and foundational math.",
                    "hourly_rate": 280.0,
                    "fixed_rate": None,
                    "experience_years": 7,
                },
                {
                    "full_name": "Balasubramanian Vaidyanathan",
                    "title": "Commerce, Accountancy & Economics",
                    "description": "Ramalinga Nagar. CA-foundation tutor for Class 11 & 12 state/CBSE commerce students with practical ledger exercises.",
                    "hourly_rate": 420.0,
                    "fixed_rate": None,
                    "experience_years": 11,
                },
                {
                    "full_name": "Menaka Senthilkumar",
                    "title": "Tamil Language & Literature Tutor",
                    "description": "Ponmalai. Classical Tamil grammar, poetry appreciation, and board exam scoring techniques for school students.",
                    "hourly_rate": 300.0,
                    "fixed_rate": None,
                    "experience_years": 9,
                },
                {
                    "full_name": "Ranganathan Krishnasamy",
                    "title": "Vedic Math & Mental Aptitude Trainer",
                    "description": "Crawford. Speed math calculations, Olympiad coaching, and NTSE preparation for students aged 10-16.",
                    "hourly_rate": 380.0,
                    "fixed_rate": None,
                    "experience_years": 15,
                },
                {
                    "full_name": "Sowmya Raghavan",
                    "title": "Social Science & History Tutor",
                    "description": "Khajamalai. Interactive teaching of Indian history, geography, civics, map work, and memory retention techniques.",
                    "hourly_rate": 320.0,
                    "fixed_rate": None,
                    "experience_years": 5,
                },
            ],
            "painting": [
                {
                    "full_name": "Thangaraju Chinnathambi",
                    "title": "Contractor & Texture Wall Painting Specialist",
                    "description": "KK Nagar. Asian Paints certified painter. Interior royal play textures, stencil designs, and exterior weather-proof coatings.",
                    "hourly_rate": 350.0,
                    "fixed_rate": None,
                    "experience_years": 13,
                },
                {
                    "full_name": "Marimuthu Pichai",
                    "title": "Interior & Exterior House Painter",
                    "description": "Woraiyur. Wall putty finishing, primer application, emulsion painting, and glossy enamel for gates and grills.",
                    "hourly_rate": 280.0,
                    "fixed_rate": None,
                    "experience_years": 9,
                },
                {
                    "full_name": "Elangovan Vairavan",
                    "title": "Waterproofing & Dampness Treatment Expert",
                    "description": "Thillai Nagar. Terrace waterproofing, Dr. Fixit chemical coating, crack filling, and anti-fungal paint.",
                    "hourly_rate": 400.0,
                    "fixed_rate": None,
                    "experience_years": 11,
                },
                {
                    "full_name": "Shanmugam Arumugam",
                    "title": "Wood Polish & Duco Painting Craftsman",
                    "description": "Cantonment. Melamine polish for teak wood doors, polyurethane coatings for furniture, and duco spray paint.",
                    "hourly_rate": 380.0,
                    "fixed_rate": None,
                    "experience_years": 14,
                },
                {
                    "full_name": "Karuppusamy Velan",
                    "title": "Fast Commercial & Office Painter",
                    "description": "Ariyamangalam. Rapid turnaround for shops, clinics, and offices with low-VOC odorless paints.",
                    "hourly_rate": 320.0,
                    "fixed_rate": None,
                    "experience_years": 8,
                },
                {
                    "full_name": "Veeramani Perumal",
                    "title": "Decorative Wall Art & Wallpaper Installer",
                    "description": "Srirangam. Wallpaper pasting, customized murals, geometric wall accents, and ceiling distemper.",
                    "hourly_rate": 360.0,
                    "fixed_rate": None,
                    "experience_years": 7,
                },
                {
                    "full_name": "Rajendran Natarajan",
                    "title": "Budget Residential Painter",
                    "description": "Ponmalai. Affordable whitewashing, lime wash, primer, and rental house touchup painting.",
                    "hourly_rate": 240.0,
                    "fixed_rate": None,
                    "experience_years": 12,
                },
                {
                    "full_name": "Prakash Dharmalingam",
                    "title": "Epoxy Flooring & Industrial Coating Specialist",
                    "description": "Thiruverumbur. Epoxy floor coating for workshops, anti-skid terrace paints, and corrosion protection.",
                    "hourly_rate": 420.0,
                    "fixed_rate": None,
                    "experience_years": 10,
                },
                {
                    "full_name": "Selvamuthu Ramasamy",
                    "title": "Traditional Polish & Heritage Home Painter",
                    "description": "Melachinthamani. Chettinad lime plaster finishing, wooden pillars polishing, and antique surface restoration.",
                    "hourly_rate": 370.0,
                    "fixed_rate": None,
                    "experience_years": 15,
                },
                {
                    "full_name": "Manikandan Subramanian",
                    "title": "Modern Roller Painting & Color Consultant",
                    "description": "Ramalinga Nagar. Computerized color shade selection, smooth roller finish, and spotless masking cleanup.",
                    "hourly_rate": 300.0,
                    "fixed_rate": None,
                    "experience_years": 6,
                },
            ],
            "mechanics": [
                {
                    "full_name": "Veerappan Muthusamy",
                    "title": "Two-Wheeler Engine & Electrical Specialist",
                    "description": "Woraiyur. Multi-brand bike servicing, carburetor tuning, clutch plate replacement, and disc brake repairs.",
                    "hourly_rate": 350.0,
                    "fixed_rate": None,
                    "experience_years": 15,
                },
                {
                    "full_name": "Chandrasekar Thangavel",
                    "title": "Car Diagnostics & Periodic Maintenance",
                    "description": "Cantonment. Engine oil service, suspension overhaul, wheel alignment checks, and computerized OBD-II scanning.",
                    "hourly_rate": 480.0,
                    "fixed_rate": None,
                    "experience_years": 11,
                },
                {
                    "full_name": "Ayyappan Karuppiah",
                    "title": "Doorstep Bike Breakdown & Servicing",
                    "description": "Thillai Nagar. Mobile mechanic for puncture, battery jumpstart, chain sprocket adjustment, and general water wash.",
                    "hourly_rate": 300.0,
                    "fixed_rate": None,
                    "experience_years": 8,
                },
                {
                    "full_name": "Gopinath Selvam",
                    "title": "Car AC Repair & Gas Charging Specialist",
                    "description": "TVS Tolgate. AC cooling coil cleaning, compressor overhaul, R134a refrigerant refilling, and cabin filter change.",
                    "hourly_rate": 420.0,
                    "fixed_rate": None,
                    "experience_years": 10,
                },
                {
                    "full_name": "Nagarajan Alagappan",
                    "title": "Diesel Engine & Commercial Vehicle Mechanic",
                    "description": "Ariyamangalam. Mahindra, Tata pickup, and light commercial vehicle engine maintenance and gearbox overhauls.",
                    "hourly_rate": 400.0,
                    "fixed_rate": None,
                    "experience_years": 16,
                },
                {
                    "full_name": "Vignesh Dharmaraj",
                    "title": "Scooter & Automatic Two-Wheeler Expert",
                    "description": "KK Nagar. Activa, Jupiter, Access CVT belt replacement, variator tuning, and throttle body cleaning.",
                    "hourly_rate": 280.0,
                    "fixed_rate": None,
                    "experience_years": 6,
                },
                {
                    "full_name": "Ramasamy Chinnasamy",
                    "title": "Car Electricals & Battery Specialist",
                    "description": "Palakkarai. Amaron/Exide battery sales, alternator servicing, wiring harness repairs, and central locking fixes.",
                    "hourly_rate": 340.0,
                    "fixed_rate": None,
                    "experience_years": 12,
                },
                {
                    "full_name": "Kumaravel Boominathan",
                    "title": "Auto Body Repair & Denting Specialist",
                    "description": "Ponmalai. Paintless dent removal, bumper welding, rust treatment, and scratch polishing.",
                    "hourly_rate": 380.0,
                    "fixed_rate": None,
                    "experience_years": 9,
                },
                {
                    "full_name": "Dhandapani Vaithiyalingam",
                    "title": "Heavy Vehicle & Tractor Mechanic",
                    "description": "Thiruverumbur. Tractor hydraulics, brake shoe relining, diesel injector calibration, and farm equipment care.",
                    "hourly_rate": 450.0,
                    "fixed_rate": None,
                    "experience_years": 18,
                },
                {
                    "full_name": "Sudhakar Meenakshisundaram",
                    "title": "Superbike & Royal Enfield Specialist",
                    "description": "Srirangam. Bullet tappet adjustment, custom exhaust fitting, fork oil change, and long-ride preparedness check.",
                    "hourly_rate": 500.0,
                    "fixed_rate": None,
                    "experience_years": 7,
                },
            ],
            "cleaning": [
                {
                    "full_name": "Jayalakshmi Manickam",
                    "title": "Deep Home & Kitchen Degreasing Specialist",
                    "description": "Thillai Nagar. High pressure steam cleaning, chimney oil removal, kitchen tile scrub, and cabinet sanitization.",
                    "hourly_rate": 250.0,
                    "fixed_rate": None,
                    "experience_years": 8,
                },
                {
                    "full_name": "Kannagi Thangaraj",
                    "title": "Bathroom Acid Wash & Descaling Expert",
                    "description": "Woraiyur. Hard water stain removal, ceramic scrubbing, tap chrome shine restoration, and drain deodorization.",
                    "hourly_rate": 220.0,
                    "fixed_rate": None,
                    "experience_years": 6,
                },
                {
                    "full_name": "Arulmozhi Chinnathambi",
                    "title": "Full House Move-In Deep Cleaning",
                    "description": "KK Nagar. Complete deep scrub of empty flats before housewarming, window tracks, fan blades, and floor buffing.",
                    "hourly_rate": 300.0,
                    "fixed_rate": None,
                    "experience_years": 10,
                },
                {
                    "full_name": "Saradha Natarajan",
                    "title": "Sofa, Mattress & Carpet Shampooing Specialist",
                    "description": "Cantonment. Injection-extraction fabric cleaning, stain removal from upholstery, and dust mite elimination.",
                    "hourly_rate": 350.0,
                    "fixed_rate": None,
                    "experience_years": 7,
                },
                {
                    "full_name": "Parvathi Alaguraj",
                    "title": "Office & Commercial Janitorial Cleaner",
                    "description": "TVS Tolgate. Daily and weekly commercial cleaning for corporate offices, banks, and retail outlets.",
                    "hourly_rate": 240.0,
                    "fixed_rate": None,
                    "experience_years": 9,
                },
                {
                    "full_name": "Rajeshwari Balu",
                    "title": "Overhead Water Tank & Sump Cleaner",
                    "description": "Srirangam. Sludge suction, UV disinfection, bleaching treatment, and high pressure jet washing for sumps and tanks.",
                    "hourly_rate": 280.0,
                    "fixed_rate": None,
                    "experience_years": 11,
                },
                {
                    "full_name": "Vasantha Kumaravel",
                    "title": "Glass & Façade Window Cleaning Expert",
                    "description": "Ponmalai. Streak-free glass cleaning, balcony mesh scrubbing, sunshade pressure washing, and cobweb removal.",
                    "hourly_rate": 260.0,
                    "fixed_rate": None,
                    "experience_years": 5,
                },
                {
                    "full_name": "Chandrakantha Selvam",
                    "title": "Floor Polishing & Scrubbing Contractor",
                    "description": "Melachinthamani. Single disc machine scrubbing for marble, mosaic, and vitrified tiles with shine wax.",
                    "hourly_rate": 320.0,
                    "fixed_rate": None,
                    "experience_years": 12,
                },
                {
                    "full_name": "Thangamuthu Periyasamy",
                    "title": "Post-Construction Debris & Stain Cleanup",
                    "description": "Ariyamangalam. Paint splatter scraping, cement deposit removal, acid-free tile cleaning, and site handover prep.",
                    "hourly_rate": 290.0,
                    "fixed_rate": None,
                    "experience_years": 8,
                },
                {
                    "full_name": "Lakshmi Duraisamy",
                    "title": "Elderly Home Daily Sanitization & Dusting",
                    "description": "Ramalinga Nagar. Gentle, hygienic daily home cleaning, kitchen hygiene maintenance, and washroom sanitization.",
                    "hourly_rate": 200.0,
                    "fixed_rate": None,
                    "experience_years": 6,
                },
            ],
            "delivery": [
                {
                    "full_name": "Sivaraman Thangavel",
                    "title": "Fast Intra-City Courier & Document Delivery",
                    "description": "Cantonment. Urgent court paper transport, bank document delivery, and corporate courier runs across Trichy in 60 mins.",
                    "hourly_rate": 250.0,
                    "fixed_rate": None,
                    "experience_years": 6,
                },
                {
                    "full_name": "Manikandan Kathiresan",
                    "title": "Local Grocery & Medical Delivery Specialist",
                    "description": "Thillai Nagar. Temperature-safe medicine transport from Apollo/Kauvery pharmacies and fresh organic grocery delivery.",
                    "hourly_rate": 200.0,
                    "fixed_rate": None,
                    "experience_years": 4,
                },
                {
                    "full_name": "Prabhakaran Sethuraman",
                    "title": "Heavy Parcel & Retail Goods Transporter",
                    "description": "Ariyamangalam. Reliable 3-wheeler pickup and drop for textile bundles, hardware goods, and electrical supplies.",
                    "hourly_rate": 380.0,
                    "fixed_rate": None,
                    "experience_years": 9,
                },
                {
                    "full_name": "Vignesh Perumal",
                    "title": "E-Commerce & Package Delivery Rider",
                    "description": "KK Nagar. Fast parcel pickup, returns handling, and fragile item transport with safe container boxes.",
                    "hourly_rate": 220.0,
                    "fixed_rate": None,
                    "experience_years": 5,
                },
                {
                    "full_name": "Maruthu Pandian",
                    "title": "Food & Bakery Catering Transport Specialist",
                    "description": "Woraiyur. Specialized insulated carrier for hot meals, tiered celebration cakes, and bulk snack boxes for functions.",
                    "hourly_rate": 280.0,
                    "fixed_rate": None,
                    "experience_years": 7,
                },
                {
                    "full_name": "Aravind Swaminathan",
                    "title": "Inter-Office Dispatch & Sample Runner",
                    "description": "Srirangam. Diagnostic lab blood sample transport, blueprint delivery, and signed contract turnaround.",
                    "hourly_rate": 240.0,
                    "fixed_rate": None,
                    "experience_years": 4,
                },
                {
                    "full_name": "Jayaprakash Narayanan",
                    "title": "Luggage & Station Pickup Drop Service",
                    "description": "Trichy Junction & Central Bus Stand. Safe handling of heavy luggage, airport baggage drop, and senior citizen assistance.",
                    "hourly_rate": 260.0,
                    "fixed_rate": None,
                    "experience_years": 8,
                },
                {
                    "full_name": "Thiruvenkadam Srinivasan",
                    "title": "Spare Parts & Emergency Mechanic Supply Delivery",
                    "description": "TVS Tolgate. Auto spare parts collection from local dealers and direct delivery to mechanics on site.",
                    "hourly_rate": 230.0,
                    "fixed_rate": None,
                    "experience_years": 6,
                },
                {
                    "full_name": "Senthilvel Govindasamy",
                    "title": "Event Material & Gift Hamper Dispatcher",
                    "description": "Ponmalai. Festival sweet box distribution, wedding return gift hampers, and bulk invitation card deliveries.",
                    "hourly_rate": 270.0,
                    "fixed_rate": None,
                    "experience_years": 10,
                },
                {
                    "full_name": "Karunakaran Veerappan",
                    "title": "Green Vegetable & Wholesale Market Runner",
                    "description": "Gandhi Market & Melachinthamani. Early morning wholesale mandi pickup and timely delivery to restaurants and stores.",
                    "hourly_rate": 250.0,
                    "fixed_rate": None,
                    "experience_years": 8,
                },
            ],
        }

        # -------------------------------------------------------------
        # 5. Review Comments Pool
        # -------------------------------------------------------------
        review_templates = [
            (5, "Exceptional work! Very knowledgeable and polite. Fixed our problem in no time."),
            (5, "Highly recommended professional in Trichy. Quality craftsmanship and fair pricing."),
            (4, "Very punctual and did clean, professional work. Will definitely hire again."),
            (4, "Good service and neat execution. Arrived right on time."),
            (3, "Work was completed properly. Took a bit longer than expected but good quality overall."),
            (5, "Top-notch service! Thoroughly impressed with their attention to detail."),
        ]

        # -------------------------------------------------------------
        # 6. Top Up Each Category to Exactly 10 Active Providers
        # -------------------------------------------------------------
        now = datetime.now(timezone.utc)
        summary_records = []
        total_new_providers = 0
        total_new_bookings = 0
        total_new_reviews = 0

        TARGET_PER_CATEGORY = 10

        for cat_spec in categories_spec:
            cat_key = cat_spec["category_name"].strip().lower()
            category_obj = category_map[cat_key]

            # Count current active profiles in this category
            current_active = (
                db.query(Profile)
                .filter(Profile.category_id == category_obj.category_id, Profile.is_active == True)
                .count()
            )

            needed = max(0, TARGET_PER_CATEGORY - current_active)
            added_count = 0

            if needed > 0 and cat_key in provider_catalog:
                candidates = provider_catalog[cat_key]

                # Identify which candidate full_names already have profiles in this category
                existing_provider_names = {
                    u.full_name.strip().lower()
                    for u in db.query(User)
                    .join(Profile, User.user_id == Profile.user_id)
                    .filter(Profile.category_id == category_obj.category_id)
                    .all()
                }

                # Filter candidates that are not already present
                available_candidates = [
                    c for c in candidates if c["full_name"].strip().lower() not in existing_provider_names
                ]

                # Take up to `needed` candidates
                selected_candidates = available_candidates[:needed]

                for idx, c_data in enumerate(selected_candidates):
                    phone = get_next_fake_phone()
                    email = f"{c_data['full_name'].lower().replace(' ', '.')}@example.com"

                    user = User(
                        full_name=c_data["full_name"],
                        phone_number=phone,
                        email=email,
                        user_type="provider",
                    )
                    db.add(user)
                    db.flush()

                    profile = Profile(
                        user_id=user.user_id,
                        category_id=category_obj.category_id,
                        title=c_data["title"],
                        description=c_data["description"],
                        hourly_rate=c_data["hourly_rate"],
                        fixed_rate=c_data["fixed_rate"],
                        experience_years=c_data["experience_years"],
                        is_active=True,
                    )
                    db.add(profile)
                    db.flush()
                    added_count += 1
                    total_new_providers += 1

                    # Roughly half of the new providers get 1 to 3 reviews (varied 3-5 rating)
                    if idx % 2 == 0:
                        num_reviews = (idx % 3) + 1  # 1, 2, or 3 reviews
                        for r_idx in range(num_reviews):
                            client = demo_customers[(idx + r_idx) % len(demo_customers)]
                            stars, comment = review_templates[(idx * 2 + r_idx) % len(review_templates)]
                            booking_days_ago = 5 + (idx * 3 + r_idx * 4) % 30
                            sched_time = now - timedelta(days=booking_days_ago, hours=3)
                            comp_time = sched_time + timedelta(hours=2)

                            booking = Booking(
                                client_id=client.user_id,
                                provider_id=user.user_id,
                                profile_id=profile.profile_id,
                                status="paid",
                                agreed_price=float(c_data["hourly_rate"] * 2 if c_data["hourly_rate"] else 500.0),
                                scheduled_time=sched_time,
                                completed_at=comp_time,
                            )
                            db.add(booking)
                            db.flush()
                            total_new_bookings += 1

                            review = Review(
                                booking_id=booking.booking_id,
                                reviewer_id=client.user_id,
                                reviewee_id=user.user_id,
                                rating_stars=stars,
                                comment_text=comment,
                                created_at=comp_time + timedelta(minutes=30),
                            )
                            db.add(review)
                            total_new_reviews += 1

                db.commit()

            final_active = (
                db.query(Profile)
                .filter(Profile.category_id == category_obj.category_id, Profile.is_active == True)
                .count()
            )

            summary_records.append({
                "category": category_obj.category_name,
                "prev_active": current_active,
                "added": added_count,
                "final_active": final_active,
            })

        # -------------------------------------------------------------
        # 7. Print Category-by-Category Summary
        # -------------------------------------------------------------
        print("\n" + "=" * 70)
        print("                  SEEDING CATEGORY TOP-UP SUMMARY")
        print("=" * 70)
        print(f"{'Category':<16} | {'Previous Active':<15} | {'Added':<8} | {'Final Active':<12}")
        print("-" * 70)
        for s in summary_records:
            print(f"{s['category']:<16} | {s['prev_active']:<15} | {s['added']:<8} | {s['final_active']:<12}")
        print("=" * 70)
        print(f"Total New Providers Created : {total_new_providers}")
        print(f"Total Paid Bookings Created : {total_new_bookings}")
        print(f"Total Reviews Created       : {total_new_reviews}")
        print("=" * 70)

    except Exception as e:
        db.rollback()
        print(f"Error during seeding: {e}")
        raise e
    finally:
        db.close()


if __name__ == "__main__":
    seed_data()
